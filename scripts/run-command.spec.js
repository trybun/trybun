import { spawn } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterAll, describe, expect, it, onTestFinished, vi } from 'vitest';
import { dockerEnv } from './build-deployment-package.js';
import { runCommand } from './run-command.js';

const NODE = process.execPath;
const folder = mkdtempSync(join(tmpdir(), 'trybun-run-command-'));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

/** A new file in the test's folder, e.g. for the PID a child writes. */
let files = 0;
const newFile = (name) => join(folder, `${name}-${++files}`);

/**
 * Whether a process lives. On Linux a zombie (`Z`: dead, not yet reaped) counts as gone, so the
 * check does not depend on a PID 1 that reaps orphans, which a container may lack.
 */
function isAlive(pid) {
  try {
    process.kill(pid, 0);
  } catch (error) {
    if (error.code === 'ESRCH') {
      return false;
    }
    throw error;
  }
  if (process.platform !== 'linux') {
    return true;
  }
  try {
    // The state follows the name in parentheses, which may itself contain spaces.
    const stat = readFileSync(`/proc/${pid}/stat`, 'utf8');
    return stat.slice(stat.lastIndexOf(')') + 2)[0] !== 'Z';
  } catch {
    return false;
  }
}

const pidIn = (file) => Number(readFileSync(file, 'utf8'));
const expectGone = (pid) => vi.waitFor(() => expect(isAlive(pid)).toBe(false), { timeout: 2000 });
const hasPid = (file) => existsSync(file) && /^\d+$/.test(readFileSync(file, 'utf8'));

/** Ends, after the test, a process the test started outside the reach of `runCommand`. */
const killAfterTest = (pids) =>
  onTestFinished(() => {
    if (hasPid(pids)) {
      try {
        process.kill(pidIn(pids), 'SIGKILL');
      } catch {
        // Gone already.
      }
    }
  });
const waitForPid = (file) =>
  vi.waitFor(() => expect(existsSync(file) && readFileSync(file, 'utf8')).toMatch(/^\d+$/), {
    timeout: 5000,
  });

/** Writes its PID to the file `process.argv[1]`, ignores SIGTERM as the docker CLI does, waits. */
const IGNORES_SIGTERM = `require('fs').writeFileSync(process.argv[1], String(process.pid));
process.on('SIGTERM', () => {});
setInterval(() => {}, 1000);`;

/**
 * Starts a grandchild that keeps the pipes and writes its PID to the file `process.argv[1]`, then
 * exits at once: the call is still running while the grandchild holds the pipes. With `detached`
 * the grandchild leaves the call's process group, as a process that calls `setsid` does.
 */
const leavesGrandchild = ({ isDetached }) => `const { spawn } = require('child_process');
spawn(process.execPath, ['-e', ${JSON.stringify(IGNORES_SIGTERM)}, process.argv[1]], {
  stdio: 'inherit',
  detached: ${isDetached},
}).unref();`;

/** A module script that imports `runCommand` as `run` and runs `body`. */
function script(body) {
  const file = `${newFile('script')}.mjs`;
  const module = pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), 'run-command.js'));
  writeFileSync(
    file,
    `import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { runCommand as run } from ${JSON.stringify(module.href)};
${body}`,
  );
  return file;
}

/** Starts a script with Node; `ended` resolves with how it ended. */
function start(file) {
  const parent = spawn(NODE, [file], { stdio: 'ignore' });
  const ended = new Promise((resolve) =>
    parent.on('exit', (code, signal) => resolve({ code, signal })),
  );
  return { parent, ended };
}

/** Code of a script: a call of a child that ignores SIGTERM and writes its PID to `pids`. */
const callThatHangs = (pids) =>
  `run(process.execPath, ['-e', ${JSON.stringify(IGNORES_SIGTERM)}, ${JSON.stringify(pids)}]).catch(() => {});`;

describe('runCommand (#717)', () => {
  it('gives the standard output and passes the input', async () => {
    await expect(
      runCommand(NODE, ['-e', 'process.stdin.pipe(process.stdout)'], { input: 'äb' }),
    ).resolves.toBe('äb');
  });

  it('shows the error output of a call that succeeds', async () => {
    const write = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    try {
      await runCommand(NODE, ['-e', "console.error('a warning')"]);

      expect(write).toHaveBeenCalledWith(Buffer.from('a warning\n'));
    } finally {
      write.mockRestore();
    }
  });

  it('fails with the command, its exit code and its error output', async () => {
    await expect(
      runCommand(NODE, ['-e', "console.error('broken'); process.exit(3)"]),
    ).rejects.toThrow(
      /-e console\.error\('broken'\); process\.exit\(3\) failed with exit code 3:\nbroken$/,
    );
  });

  it('fails with the command when it cannot be run', async () => {
    const error = await runCommand('trybun-no-such-command', ['x']).catch((caught) => caught);

    expect(error.message).toMatch(/^trybun-no-such-command x could not be run: /);
    expect(error.cause.code).toBe('ENOENT');
  });

  it('gives the exit code of a command that does not read its input', async () => {
    // 4 MiB fill the pipe, so writing them fails once the command has exited (EPIPE).
    await expect(
      runCommand(NODE, ['-e', 'process.exit(0)'], { input: 'x'.repeat(4 * 1024 * 1024) }),
    ).resolves.toBe('');
  });

  it('stops a call that ignores SIGTERM at the time limit, naming the command and its error output', async () => {
    const pids = newFile('pid');
    const began = Date.now();

    await expect(
      runCommand(NODE, ['-e', `console.error('stuck here');\n${IGNORES_SIGTERM}`, pids], {
        timeout: 500,
      }),
    ).rejects.toThrow(/^.+ -e .+ did not finish within 0\.5 s:\nstuck here$/s);
    expect(Date.now() - began).toBeLessThan(3000);
    await expectGone(pidIn(pids));
  });

  it('stops a grandchild that keeps the pipes after its parent has exited', async () => {
    const pids = newFile('pid');

    await expect(
      runCommand(NODE, ['-e', leavesGrandchild({ isDetached: false }), pids], { timeout: 500 }),
    ).rejects.toThrow('did not finish within 0.5 s');
    await expectGone(pidIn(pids));
  });

  it('ends a call whose pipes a process outside its group keeps, 1 s after the limit', async () => {
    const pids = newFile('pid');
    killAfterTest(pids);
    const began = Date.now();

    await expect(
      runCommand(NODE, ['-e', leavesGrandchild({ isDetached: true }), pids], { timeout: 500 }),
    ).rejects.toThrow('did not finish within 0.5 s');
    expect(Date.now() - began).toBeLessThan(3500);
  });

  it('lets a script end after such a call, with nothing of the call keeping it alive', async () => {
    const pids = newFile('pid');
    killAfterTest(pids);
    const { ended } = start(
      script(`await run(process.execPath, ['-e', ${JSON.stringify(leavesGrandchild({ isDetached: true }))}, ${JSON.stringify(pids)}], {
  timeout: 500,
}).catch(() => {});
process.exitCode = 3;`),
    );

    await expect(ended).resolves.toEqual({ code: 3, signal: null });
  });

  it('leaves no handler of the signals or of the exit behind', async () => {
    const names = ['SIGINT', 'SIGTERM', 'SIGHUP', 'exit'];
    const before = names.map((name) => process.listenerCount(name));

    await runCommand(NODE, ['-e', '']);
    await runCommand(NODE, ['-e', 'process.exit(1)']).catch(() => undefined);

    expect(names.map((name) => process.listenerCount(name))).toEqual(before);
  });

  it.each(['SIGINT', 'SIGTERM'])(
    'stops the running call when the script itself gets %s, and ends by that signal',
    async (signal) => {
      const pids = newFile('pid');
      const { parent, ended } = start(script(callThatHangs(pids)));
      await waitForPid(pids);

      parent.kill(signal);

      await expect(ended).resolves.toEqual({ code: null, signal });
      await expectGone(pidIn(pids));
    },
  );

  it.each(['on', 'once'])(
    'leaves the end to a listener of the script (process.%s), and watches the calls after the signal',
    async (method) => {
      const pids = newFile('pid');
      const report = newFile('report');
      const { parent, ended } = start(
        script(`let heard = 0;
let watching;
process.${method}('SIGTERM', () => {
  heard += 1;
  // After every listener of this signal, before the stopped call has ended: a new call is watched.
  queueMicrotask(() => {
    run(process.execPath, ['-e', 'setTimeout(() => {}, 5000)']).catch(() => {});
    watching = process.listenerCount('SIGINT');
  });
  setTimeout(() => {
    writeFileSync(${JSON.stringify(report)}, JSON.stringify({ heard, watching }));
    process.exit(0);
  }, 300);
});
${callThatHangs(pids)}`),
      );
      await waitForPid(pids);

      parent.kill('SIGTERM');

      await expect(ended).resolves.toEqual({ code: 0, signal: null });
      expect(JSON.parse(readFileSync(report, 'utf8'))).toEqual({ heard: 1, watching: 1 });
      await expectGone(pidIn(pids));
    },
  );

  it('stops the running call when the script exits', async () => {
    const pids = newFile('pid');
    const { ended } = start(
      script(`${callThatHangs(pids)}
setInterval(() => {
  if (existsSync(${JSON.stringify(pids)}) && /^\\d+$/.test(readFileSync(${JSON.stringify(pids)}, 'utf8'))) {
    process.exit(7);
  }
}, 50);`),
    );

    await expect(ended).resolves.toEqual({ code: 7, signal: null });
    await waitForPid(pids);
    await expectGone(pidIn(pids));
  });

  // Docker's own behaviour, which the time limit is built for: the docker CLI does not pass a
  // SIGTERM on to the Compose plugin (docker/cli#4402). Linux, to find the processes by their
  // working folder in /proc.
  it.runIf(process.platform === 'linux')(
    'stops a hung docker compose with its plugin',
    async () => {
      const work = mkdtempSync(join(folder, 'docker-'));
      const fifo = join(work, 'never-written.yaml');
      await runCommand('mkfifo', [fifo]);
      const began = Date.now();

      await expect(
        runCommand('docker', ['compose', '--file', '-', 'config', '--format', 'json'], {
          input: `include:\n  - ${fifo}\nservices:\n  a:\n    image: a\n`,
          cwd: work,
          env: dockerEnv(),
          timeout: 2000,
        }),
      ).rejects.toThrow('docker compose --file - config --format json did not finish within 2 s');
      expect(Date.now() - began).toBeLessThan(6000);
      const left = () =>
        readdirSync('/proc').filter((pid) => {
          try {
            return /^\d+$/.test(pid) && readlinkSync(`/proc/${pid}/cwd`) === work;
          } catch {
            return false;
          }
        });
      await vi.waitFor(() => expect(left()).toEqual([]), { timeout: 2000 });
    },
    15_000,
  );
});
