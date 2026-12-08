// Deployment package of a release (§15.4): everything an Administrator needs to install and run
// Trybun from the published images, without the source code.
// Usage: node scripts/build-deployment-package.js <version> <output directory>
// Writes `trybun-<version>.tar.gz` with the folder `trybun-<version>/`.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { parseVersion } from './release.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Label of a service with the hash of the files it mounts from the package (#690, §15.7). */
export const MOUNTS_LABEL = 'io.github.trybun.mounts-sha256';

/**
 * Files of the package besides `compose.yaml` and the files it mounts, by their path in the
 * repository and in the package.
 */
const FILES = [
  { from: '.env.example', to: '.env.example' },
  { from: 'deploy/INSTALL.md', to: 'INSTALL.md' },
  // The command of the package (`./trybun install`); the copy keeps its executable bit.
  { from: 'deploy/trybun', to: 'trybun' },
  { from: 'LICENSE', to: 'LICENSE' },
  // `./trybun update` shows its entries (§15.7); release-please writes it with the first release.
  { from: 'CHANGELOG.md', to: 'CHANGELOG.md', isOptional: true },
];

const BUILD = /^(\s*)build:/;
const SERVICE_KEY = /^ {2}([A-Za-z0-9._-]+):\s*(#.*)?$/;
const VERSION_DEFAULT = /\$\{TRYBUN_VERSION:-latest\}/g;

/**
 * The `compose.yaml` of the package: the images of the release instead of `latest`, and without
 * the `build:` sections, so Compose only pulls the published images (§15.4).
 * @param {string} compose content of the repository's `compose.yaml`
 * @param {string} version
 */
export function packageCompose(compose, version) {
  const lines = [];
  let buildIndent = -1;
  for (const line of compose.split('\n')) {
    const indent = line.length - line.trimStart().length;
    if (buildIndent >= 0 && line.trim() !== '' && indent > buildIndent) {
      continue;
    }
    buildIndent = -1;
    const build = BUILD.exec(line);
    if (build) {
      buildIndent = build[1].length;
      continue;
    }
    lines.push(line);
  }
  const result = lines.join('\n').replace(VERSION_DEFAULT, `\${TRYBUN_VERSION:-${version}}`);
  if (/:-latest\}/.test(result)) {
    throw new Error('compose.yaml refers to a `latest` image the package cannot pin');
  }
  return result;
}

/**
 * Files and folders each service of `compose.yaml` mounts from the folder of `compose.yaml` (e.g.
 * the Caddy and Keycloak configuration), by service; services without such a mount are left out.
 * Only the short syntax `./<path>:<target>[:<mode>]` (and `.` for the installation folder) is
 * used, so any other bind mount is refused rather than missed.
 * @param {string} compose
 * @returns {Map<string, string[]>} paths relative to the folder of `compose.yaml`
 */
export function serviceBindMounts(compose) {
  const result = new Map();
  const services = parse(compose, { merge: true })?.services ?? {};
  for (const [service, definition] of Object.entries(services)) {
    const paths = [];
    for (const volume of definition?.volumes ?? []) {
      if (typeof volume !== 'string') {
        throw new Error(`${service}: write the volume in the short syntax ./<path>:<target>`);
      }
      const source = volume.split(':')[0];
      if (source === '.') {
        // The installation folder itself (backup reads `.env`): an update replaces what is in it,
        // never the folder, so the mount stays current; and it is not part of the package.
        continue;
      }
      if (source.startsWith('./')) {
        paths.push(source.slice(2));
      } else if (source.startsWith('/') || source.startsWith('.')) {
        throw new Error(`${service}: the package cannot ship the bind mount ${source}`);
      }
    }
    if (paths.length > 0) {
      result.set(service, paths);
    }
  }
  return result;
}

/**
 * Files and folders that `compose.yaml` mounts from its own folder; the package must contain them.
 * @param {string} compose
 * @returns {string[]} paths relative to the folder of `compose.yaml`
 */
export function bindMounts(compose) {
  return [...new Set([...serviceBindMounts(compose).values()].flat())];
}

/**
 * SHA-256 of the files under the given paths: each file's path, whether it is executable, its size
 * and content, in the order of the paths. A change of any of them changes the hash; the same files
 * give the same hash again.
 * @param {string} folder folder the paths are relative to
 * @param {string[]} paths files or folders
 */
export function filesHash(folder, paths) {
  const hash = createHash('sha256');
  const add = (path) => {
    const stat = lstatSync(join(folder, path));
    if (stat.isDirectory()) {
      for (const name of readdirSync(join(folder, path)).sort()) {
        add(`${path}/${name}`);
      }
    } else if (stat.isFile()) {
      const executable = (stat.mode & 0o111) !== 0 ? 'x' : '-';
      hash.update(`${path}\0${executable}\0${stat.size}\0`);
      hash.update(readFileSync(join(folder, path)));
    } else {
      throw new Error(`${path} is neither a file nor a folder`);
    }
  };
  for (const path of [...paths].sort()) {
    add(path);
  }
  return hash.digest('hex');
}

/**
 * `compose.yaml` with a label on each given service. Compose recreates a container when its
 * configuration changes, but it never looks into the files the container mounts, and an update
 * replaces the package's folders, so a container left running would keep the old (or a deleted)
 * folder (#690). A label with the hash of the service's mounted files makes such a change a change
 * of its configuration.
 * @param {string} compose
 * @param {Map<string, string>} hashes by service
 */
export function withMountsLabels(compose, hashes) {
  const services = parse(compose, { merge: true })?.services ?? {};
  for (const service of hashes.keys()) {
    if (!(service in services)) {
      throw new Error(`compose.yaml has no service ${service}`);
    }
    if (services[service]?.labels !== undefined) {
      throw new Error(`${service} has labels; add ${MOUNTS_LABEL} to them`);
    }
  }
  const lines = [];
  let isInServices = false;
  for (const line of compose.split('\n')) {
    lines.push(line);
    if (/^\S/.test(line)) {
      isInServices = /^services:\s*$/.test(line);
      continue;
    }
    const service = isInServices ? SERVICE_KEY.exec(line)?.[1] : undefined;
    if (service !== undefined && hashes.has(service)) {
      lines.push('    labels:', `      ${MOUNTS_LABEL}: '${hashes.get(service)}'`);
    }
  }
  return lines.join('\n');
}

/**
 * Writes the package folder and its archive.
 * @param {string} version
 * @param {string} output
 * @returns {string} path of the archive
 */
export function buildDeploymentPackage(version, output) {
  if (!parseVersion(version) || version.startsWith('v')) {
    throw new Error(`Not a version: ${version}`);
  }
  const name = `trybun-${version}`;
  const folder = join(output, name);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  const compose = readFileSync(join(ROOT, 'compose.yaml'), 'utf8');
  const mounts = serviceBindMounts(compose);
  const files = [...FILES, ...bindMounts(compose).map((path) => ({ from: path, to: path }))];
  for (const { from, to, isOptional } of files) {
    if (isOptional && !existsSync(join(ROOT, from))) {
      continue;
    }
    cpSync(join(ROOT, from), join(folder, to), { recursive: true });
  }
  // Hashed from the copies, so the labels describe exactly the files the package ships.
  const hashes = new Map(
    [...mounts].map(([service, paths]) => [service, filesHash(folder, paths)]),
  );
  writeFileSync(
    join(folder, 'compose.yaml'),
    withMountsLabels(packageCompose(compose, version), hashes),
  );
  const archive = join(output, `${name}.tar.gz`);
  execFileSync('tar', ['-czf', archive, '-C', output, name]);
  return archive;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [version, output] = process.argv.slice(2);
  if (!version || !output) {
    process.stderr.write('Usage: node scripts/build-deployment-package.js <version> <output>\n');
    process.exit(2);
  }
  process.stdout.write(`${buildDeploymentPackage(version, resolve(output))}\n`);
}
