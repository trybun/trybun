// Runs an external command of a script with a time limit that really stops it (#717).
import { spawn } from 'node:child_process';

/** The time limit of one call: about 3.4 times the slowest cold `docker compose config` in CI. */
export const COMMAND_TIMEOUT = 20_000;

/** The process groups of the calls still running, by the PID of their leader. */
const running = new Set();
const SIGNALS = ['SIGINT', 'SIGTERM', 'SIGHUP'];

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
 * does not reach, so its group is killed first; then the signal is raised again, so the script
 * ends as it would have without this handler.
 */
function onSignal(signal) {
  killRunning();
  unwatch();
  process.kill(process.pid, signal);
}

function watch() {
  process.on('exit', killRunning);
  for (const signal of SIGNALS) {
    process.on(signal, onSignal);
  }
}

function unwatch() {
  process.off('exit', killRunning);
  for (const signal of SIGNALS) {
    process.off(signal, onSignal);
  }
}

function track(pid) {
  if (running.size === 0) {
    watch();
  }
  running.add(pid);
}

function untrack(pid) {
  running.delete(pid);
  if (running.size === 0) {
    unwatch();
  }
}

/**
 * Runs `file` with `args` and gives its standard output. A call that is not finished within
 * `timeout` fails with an error naming the command, and its whole process group is killed.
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
    let isTimedOut = false;
    let timer;
    child.stdout.on('data', (chunk) => stdout.push(chunk));
    child.stderr.on('data', (chunk) => stderr.push(chunk));
    child.on('error', (error) => {
      clearTimeout(timer);
      if (child.pid !== undefined) {
        untrack(child.pid);
      }
      reject(new Error(`${command} could not be run: ${error.message}`, { cause: error }));
    });
    if (child.pid === undefined) {
      return; // It did not start; 'error' reports why.
    }
    track(child.pid);
    timer = setTimeout(() => {
      isTimedOut = true;
      killGroup(child.pid);
    }, timeout);
    // Waits for the pipes too ('close', not 'exit'): a process of the group that keeps them open
    // is still the call running, and the time limit ends it.
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      untrack(child.pid);
      const errors = Buffer.concat(stderr).toString('utf8').trim();
      if (isTimedOut) {
        reject(new Error(`${command} did not finish within ${timeout / 1000} s`));
      } else if (code !== 0) {
        const end = code === null ? `was stopped by ${signal}` : `failed with exit code ${code}`;
        reject(new Error(`${command} ${end}${errors === '' ? '' : `:\n${errors}`}`));
      } else {
        resolve(Buffer.concat(stdout).toString('utf8'));
      }
    });
    if (input !== undefined) {
      // A command that exits without reading its input closes the pipe: its exit code tells.
      child.stdin.on('error', () => undefined);
      child.stdin.end(input);
    }
  });
}
