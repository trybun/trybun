// Runs an external command of a script with a time limit that really stops it (#717).
import { spawn } from 'node:child_process';

/** The time limit of one call: about 3.4 times the slowest cold `docker compose config` in CI. */
export const COMMAND_TIMEOUT = 20_000;

/** The process groups of the calls still running, by the PID of their leader. */
const running = new Set();
const SIGNALS = ['SIGINT', 'SIGTERM', 'SIGHUP'];
/** Whether the handlers of the script's own end are installed. */
let isWatching = false;

/**
 * How long a call may keep its pipes open after its group was killed: a process that left the
 * group (`setsid`) or is stuck in the kernel keeps them open, and the call must still end, as
 * Go's `WaitDelay` does.
 */
const PIPES_DELAY = 1000;

function killGroup(pid) {
  try {
    process.kill(-pid, 'SIGKILL');
  } catch {
    // The group is gone already.
  }
}

function killRunning() {
  for (const pid of running) {
    killGroup(pid);
  }
}

/**
 * The script itself is stopped: a call runs in its own process group, which the terminal's Ctrl+C
 * does not reach, so its group is killed first. Then the signal is raised again, so the script
 * ends as it would have without this handler – unless the script listens to that signal itself
 * (also with `once`, or through a library): this handler runs before every other listener, so it
 * sees them all, and they decide.
 */
function onSignal(signal) {
  killRunning();
  unwatch();
  if (process.listenerCount(signal) === 0) {
    process.kill(process.pid, signal);
  }
}

function watch() {
  isWatching = true;
  process.on('exit', killRunning);
  for (const signal of SIGNALS) {
    process.prependListener(signal, onSignal);
  }
}

function unwatch() {
  isWatching = false;
  process.off('exit', killRunning);
  for (const signal of SIGNALS) {
    process.off(signal, onSignal);
  }
}

function track(pid) {
  running.add(pid);
  if (!isWatching) {
    watch();
  }
}

function untrack(pid) {
  running.delete(pid);
  if (running.size === 0 && isWatching) {
    unwatch();
  }
}

/**
 * Runs `file` with `args` and gives its standard output; the error output of a call that succeeds
 * goes to the script's own. A call that is not finished within `timeout` fails with an error naming
 * the command, and its whole process group is killed; a process outside the group that keeps the
 * output open (it called `setsid`) is waited for 1 s more, then left behind.
 *
 * Why not `execFileSync` with `timeout`: it signals only the direct child and then waits until it
 * exits, but the `docker` CLI ignores the first SIGTERM and does not pass it on to the Compose
 * plugin, so a hung `docker compose` never returned; with SIGKILL the plugin was left running.
 * The call therefore runs in a process group of its own (`detached`), and SIGKILL goes to the whole
 * group, as Node's maintainers advise (nodejs/node#43704). Unix only, as the server and CI are.
 * A process stuck in the kernel (e.g. on a hung network mount) cannot be killed by any signal.
 * @param {string} file
 * @param {string[]} args
 * @param {{ input?: string, cwd?: string, env?: NodeJS.ProcessEnv, timeout?: number }} [options]
 * @returns {Promise<string>} the standard output, as UTF-8
 */
export function runCommand(file, args, { input, cwd, env, timeout = COMMAND_TIMEOUT } = {}) {
  const command = [file, ...args].join(' ');
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, {
      cwd,
      env,
      detached: true,
      stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'],
    });
    const stdout = [];
    const stderr = [];
    const timers = [];
    let isSettled = false;
    let isTimedOut = false;
    const errorOutput = () => Buffer.concat(stderr).toString('utf8').trim();
    const withErrors = (message) => {
      const errors = errorOutput();
      return errors === '' ? message : `${message}:\n${errors}`;
    };
    /**
     * Ends the call once: its timers stop and its group is no longer the script's to kill. After
     * the delay for the pipes, the child's 'close' may still come; without this guard it would
     * untrack its PID again – by then perhaps the PID of a new call. No test can make the system
     * reuse a PID that soon, so none covers it.
     */
    const settle = (end) => {
      if (isSettled) {
        return;
      }
      isSettled = true;
      timers.forEach(clearTimeout);
      if (child.pid !== undefined) {
        untrack(child.pid);
      }
      end();
    };
    child.stdout.on('data', (chunk) => stdout.push(chunk));
    child.stderr.on('data', (chunk) => stderr.push(chunk));
    child.on('error', (error) => {
      settle(() =>
        reject(new Error(`${command} could not be run: ${error.message}`, { cause: error })),
      );
    });
    if (child.pid === undefined) {
      return; // It did not start; 'error' reports why.
    }
    track(child.pid);
    const timedOut = () =>
      new Error(withErrors(`${command} did not finish within ${timeout / 1000} s`));
    timers.push(
      setTimeout(() => {
        isTimedOut = true;
        killGroup(child.pid);
        timers.push(
          setTimeout(() => {
            // The group is dead, but something outside it keeps the pipes: stop waiting for them.
            for (const stream of [child.stdin, child.stdout, child.stderr]) {
              stream?.destroy();
            }
            // A leader stuck in the kernel never exits; the script must not wait for it either. No
            // test can put a process into that state, so none covers this line.
            child.unref();
            settle(() => reject(timedOut()));
          }, PIPES_DELAY),
        );
      }, timeout),
    );
    // Waits for the pipes too ('close', not 'exit'): a process of the group that keeps them open
    // is still the call running, and the time limit ends it.
    child.on('close', (code, signal) => {
      settle(() => {
        if (isTimedOut) {
          reject(timedOut());
        } else if (code === 0) {
          if (stderr.length > 0) {
            // Warnings of a call that succeeded are shown, as `execFileSync` showed them.
            process.stderr.write(Buffer.concat(stderr));
          }
          resolve(Buffer.concat(stdout).toString('utf8'));
        } else {
          const end = code === null ? `was stopped by ${signal}` : `failed with exit code ${code}`;
          reject(new Error(withErrors(`${command} ${end}`)));
        }
      });
    });
    if (input !== undefined) {
      // A command that exits without reading its input closes the pipe: its exit code tells.
      child.stdin.on('error', () => undefined);
      child.stdin.end(input);
    }
  });
}
