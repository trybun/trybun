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
import { afterAll, describe, expect, it, vi } from 'vitest';
import { dockerEnv } from './build-deployment-package.js';
import { runCommand } from './run-command.js';

const NODE = process.execPath;
const folder = mkdtempSync(join(tmpdir(), 'trybun-run-command-'));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

/** A file for the PID a child writes, so the test can check that the process is gone. */
let files = 0;
const pidFile = () => join(folder, `pid-${++files}`);

/** Whether a process lives; a zombie (killed, not yet reaped) counts as gone once it is reaped. */
function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    if (error.code === 'ESRCH') {
      return false;
    }
    throw error;
  }
}

const expectGone = (pid) => vi.waitFor(() => expect(isAlive(pid)).toBe(false), { timeout: 2000 });

/** Writes its PID to the file `process.argv[1]`, ignores SIGTERM as the docker CLI does, waits. */
const IGNORES_SIGTERM = `require('fs').writeFileSync(process.argv[1], String(process.pid));
process.on('SIGTERM', () => {});
setInterval(() => {}, 1000);`;

/**
 * Starts a grandchild that keeps the pipes and writes its PID to the file `process.argv[1]`, then
 * exits at once: the call is still running while the grandchild holds the pipes.
 */
const LEAVES_GRANDCHILD = `const { spawn } = require('child_process');
spawn(process.execPath, ['-e', ${JSON.stringify(IGNORES_SIGTERM)}, process.argv[1]], {
  stdio: 'inherit',
}).unref();`;

describe('runCommand (#717)', () => {
  it('gives the standard output and passes the input', async () => {
    await expect(
      runCommand(NODE, ['-e', 'process.stdin.pipe(process.stdout)'], { input: 'äb' }),
    ).resolves.toBe('äb');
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

  it('stops a call that ignores SIGTERM at the time limit, naming the command', async () => {
    const file = pidFile();
    const start = Date.now();

    await expect(runCommand(NODE, ['-e', IGNORES_SIGTERM, file], { timeout: 500 })).rejects.toThrow(
      /^.+ -e .+ did not finish within 0\.5 s$/s,
    );
    expect(Date.now() - start).toBeLessThan(3000);
    await expectGone(Number(readFileSync(file, 'utf8')));
  });

  it('stops a grandchild that keeps the pipes after its parent has exited', async () => {
    const file = pidFile();

    await expect(
      runCommand(NODE, ['-e', LEAVES_GRANDCHILD, file], { timeout: 500 }),
    ).rejects.toThrow('did not finish within 0.5 s');
    await expectGone(Number(readFileSync(file, 'utf8')));
  });

  it('leaves no handler of the signals or of the exit behind', async () => {
    const before = ['SIGINT', 'SIGTERM', 'SIGHUP', 'exit'].map((name) =>
      process.listenerCount(name),
    );

    await runCommand(NODE, ['-e', '']);
    await runCommand(NODE, ['-e', 'process.exit(1)']).catch(() => undefined);

    expect(
      ['SIGINT', 'SIGTERM', 'SIGHUP', 'exit'].map((name) => process.listenerCount(name)),
    ).toEqual(before);
  });

  it.each(['SIGINT', 'SIGTERM'])(
    'stops the running call when the script itself gets %s, and ends by that signal',
    async (signal) => {
      const file = pidFile();
      const script = join(folder, `interrupted-${files}.mjs`);
      const module = pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), 'run-command.js'));
      writeFileSync(
        script,
        `import { runCommand } from ${JSON.stringify(module.href)};
await runCommand(process.execPath, ['-e', ${JSON.stringify(IGNORES_SIGTERM)}, ${JSON.stringify(file)}]);`,
      );
      const parent = spawn(NODE, [script], { stdio: 'ignore' });
      await vi.waitFor(
        () => expect(existsSync(file) && readFileSync(file, 'utf8')).toMatch(/^\d+$/),
        {
          timeout: 5000,
        },
      );

      const ended = new Promise((resolve) => parent.on('exit', (code, end) => resolve(end)));
      parent.kill(signal);

      await expect(ended).resolves.toBe(signal);
      await expectGone(Number(readFileSync(file, 'utf8')));
    },
  );

  // Docker's own behaviour, which the time limit is built for: the docker CLI does not pass a
  // SIGTERM on to the Compose plugin (docker/cli#4402). Linux, to find the processes by their
  // working folder in /proc.
  it.runIf(process.platform === 'linux')(
    'stops a hung docker compose with its plugin',
    async () => {
      const work = mkdtempSync(join(folder, 'docker-'));
      const fifo = join(work, 'never-written.yaml');
      await runCommand('mkfifo', [fifo]);
      const start = Date.now();

      await expect(
        runCommand('docker', ['compose', '--file', '-', 'config', '--format', 'json'], {
          input: `include:\n  - ${fifo}\nservices:\n  a:\n    image: a\n`,
          cwd: work,
          env: dockerEnv(),
          timeout: 2000,
        }),
      ).rejects.toThrow('docker compose --file - config --format json did not finish within 2 s');
      expect(Date.now() - start).toBeLessThan(6000);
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
