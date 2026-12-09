// `.github/actions/playwright/verify-debs.sh` end to end (#718): a real signing key in a scratch
// GnuPG home, a real .deb built by dpkg-deb, and apt list files as /var/lib/apt/lists holds them
// (a clear-signed InRelease and a compressed Packages index). Linux only, with the tools of an
// Ubuntu runner (gpg, gpgv, dpkg-deb, apt-helper).
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const SCRIPT = resolve(import.meta.dirname, '../.github/actions/playwright/verify-debs.sh');
const PREFIX = 'archive.example_ubuntu_dists_noble';
const PATH_IN_RELEASE = 'main/binary-amd64/Packages';
const CODENAME = 'noble';

function hasTool(command, args) {
  return spawnSync(command, args, { stdio: 'ignore' }).status === 0;
}

const SUPPORTED =
  process.platform === 'linux' &&
  hasTool('gpg', ['--version']) &&
  hasTool('gpgv', ['--version']) &&
  hasTool('dpkg-deb', ['--version']) &&
  existsSync('/usr/lib/apt/apt-helper');

let dir;
let gnupg;

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    encoding: 'utf8',
    env: { ...process.env, GNUPGHOME: gnupg },
    ...options,
  });
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')}: ${result.stderr}`);
  }
  return result.stdout;
}

function sha256(content) {
  return createHash('sha256').update(content).digest('hex');
}

/** A signing key in its own keyring file, as gpgv reads it. */
function key(name) {
  const uid = `${name} <${name}@example.invalid>`;
  run('gpg', ['--batch', '--passphrase', '', '--quick-gen-key', uid, 'ed25519', 'sign', 'never']);
  const keyring = join(dir, `${name}.gpg`);
  writeFileSync(keyring, run('gpg', ['--export', uid], { encoding: 'buffer' }));
  return { uid, keyring };
}

/** A .deb with the given version, named as apt names it (an epoch is %3a). */
function deb(name, version) {
  const root = join(dir, `${name}-${version.replaceAll(':', '_')}`);
  mkdirSync(join(root, 'DEBIAN'), { recursive: true });
  writeFileSync(
    join(root, 'DEBIAN', 'control'),
    [
      `Package: ${name}`,
      `Version: ${version}`,
      'Architecture: all',
      'Maintainer: Trybun <test@example.invalid>',
      'Description: test package',
      '',
    ].join('\n'),
  );
  const file = join(dir, `${name}_${version.replaceAll(':', '%3a')}_all.deb`);
  run('dpkg-deb', ['--root-owner-group', '--build', root, file]);
  return file;
}

function packagesEntry(file, name, version) {
  return [
    `Package: ${name}`,
    'Architecture: all',
    `Version: ${version}`,
    `Filename: pool/main/${name}/${file.split('/').pop()}`,
    `SHA256: ${sha256(readFileSync(file))}`,
    '',
  ].join('\n');
}

/**
 * apt's list files of one suite in the directory, its InRelease signed with the key. Like
 * Ubuntu's, the InRelease also lists other indexes whose paths contain the one of the Packages
 * index (debian-installer, compressed forms), with other hashes.
 */
function suite(
  target,
  signer,
  packages,
  { name = CODENAME, codename = CODENAME, releasePackages = packages } = {},
) {
  const prefix = `archive.example_ubuntu_dists_${name}`;
  writeFileSync(join(target, `${prefix}_main_binary-amd64_Packages.gz`), gzipSync(packages));
  const other = sha256(`${releasePackages}other`);
  const release = [
    'Origin: Ubuntu',
    `Suite: ${name}`,
    `Codename: ${codename}`,
    'SHA256:',
    ` ${other} 10 main/debian-installer/binary-amd64/Packages`,
    ` ${sha256(releasePackages)} ${Buffer.byteLength(releasePackages)} ${PATH_IN_RELEASE}`,
    ` ${other} 10 ${PATH_IN_RELEASE}.gz`,
    '',
  ].join('\n');
  writeFileSync(join(target, 'Release'), release);
  run('gpg', [
    '--batch',
    '--yes',
    '--local-user',
    signer.uid,
    '--clearsign',
    '--output',
    join(target, `${prefix}_InRelease`),
    join(target, 'Release'),
  ]);
  rmSync(join(target, 'Release'));
  return target;
}

/** A directory with the list files of one suite. */
function lists(signer, packages, options) {
  return suite(mkdtempSync(join(dir, 'lists-')), signer, packages, options);
}

function verify(keyring, listsDir, ...debs) {
  return spawnSync('bash', [SCRIPT, keyring, CODENAME, listsDir, ...debs], { encoding: 'utf8' });
}

it.runIf(process.env.CI)(
  'has the tools of the check on CI, so that it is never skipped there',
  () => {
    expect(SUPPORTED).toBe(true);
  },
);

describe.runIf(SUPPORTED)('verify-debs.sh (#718)', () => {
  let ubuntu;
  let other;
  let hello;
  let world;
  let packages;

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'trybun-verify-debs-'));
    gnupg = join(dir, 'gnupg');
    mkdirSync(gnupg, { mode: 0o700 });
    ubuntu = key('ubuntu');
    other = key('other');
    hello = deb('hello', '1:1.0-1');
    world = deb('world', '2.0-1');
    packages =
      packagesEntry(hello, 'hello', '1:1.0-1') + '\n' + packagesEntry(world, 'world', '2.0-1');
  });

  afterAll(() => {
    if (gnupg) {
      spawnSync('gpgconf', ['--kill', 'all'], { env: { ...process.env, GNUPGHOME: gnupg } });
    }
    if (dir) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('verifies .deb files that a signed index names, with an epoch in the version', () => {
    const result = verify(ubuntu.keyring, lists(ubuntu, packages), hello, world);

    expect(result.stderr).toBe('');
    expect(result.stdout).toBe('Verified 2 .deb files against 1 signed indexes\n');
    expect(result.status).toBe(0);
  });

  it('rejects a .deb whose content changed', () => {
    const changed = join(mkdtempSync(join(dir, 'changed-')), 'hello_1%3a1.0-1_all.deb');
    const content = readFileSync(hello);
    // A byte of the last member (data.tar), so that dpkg-deb still reads the control fields.
    content[content.length - 10] ^= 0xff;
    writeFileSync(changed, content);

    const result = verify(ubuntu.keyring, lists(ubuntu, packages), changed, world);

    expect(result.stderr).toBe(
      'not in a signed index: hello_1%3a1.0-1_all.deb (hello_1:1.0-1_all)\n',
    );
    expect(result.status).toBe(1);
  });

  it('rejects a file that is no .deb', () => {
    // Not an ar archive at all: how dpkg-deb reads a damaged archive differs between its versions.
    const broken = join(mkdtempSync(join(dir, 'broken-')), 'hello_1%3a1.0-1_all.deb');
    writeFileSync(broken, 'not a package\n');

    const result = verify(ubuntu.keyring, lists(ubuntu, packages), broken, world);

    expect(result.stderr).toBe('not a valid .deb: hello_1%3a1.0-1_all.deb\n');
    expect(result.status).toBe(1);
  });

  it('rejects a .deb that no index names', () => {
    const only = packagesEntry(world, 'world', '2.0-1');

    const result = verify(ubuntu.keyring, lists(ubuntu, only), hello, world);

    expect(result.stderr).toBe(
      'not in a signed index: hello_1%3a1.0-1_all.deb (hello_1:1.0-1_all)\n',
    );
    expect(result.status).toBe(1);
  });

  it('rejects an index that does not match the hash in its signed InRelease', () => {
    const signedFor = packagesEntry(world, 'world', '2.0-1');

    const result = verify(
      ubuntu.keyring,
      lists(ubuntu, packages, { releasePackages: signedFor }),
      hello,
      world,
    );

    expect(result.stderr).toBe(
      `index does not match its signed InRelease: ${PREFIX}_main_binary-amd64_Packages.gz\n`,
    );
    expect(result.status).toBe(1);
  });

  it('reads the hash of an index only from the signed part of the InRelease', () => {
    const signedFor = packagesEntry(world, 'world', '2.0-1');
    const target = lists(ubuntu, packages, { releasePackages: signedFor });
    appendFileSync(
      join(target, `${PREFIX}_InRelease`),
      `SHA256:\n ${sha256(packages)} ${Buffer.byteLength(packages)} ${PATH_IN_RELEASE}\n`,
    );

    const result = verify(ubuntu.keyring, target, hello, world);

    expect(result.stderr).toBe(
      `index does not match its signed InRelease: ${PREFIX}_main_binary-amd64_Packages.gz\n`,
    );
    expect(result.status).toBe(1);
  });

  it('skips an InRelease that the keyring does not verify, so its .deb files fail', () => {
    const target = lists(other, packages);

    const result = verify(ubuntu.keyring, target, hello);

    expect(result.stderr).toBe(
      `skipped, not signed by the keyring: ${PREFIX}_InRelease (Can't check signature: No public key)\nno signed index in ${target}\n`,
    );
    expect(result.status).toBe(1);
  });

  it('verifies each suite against its own InRelease when one suite name begins another', () => {
    const target = lists(ubuntu, packagesEntry(hello, 'hello', '1:1.0-1'));
    suite(target, ubuntu, packagesEntry(world, 'world', '2.0-1'), { name: 'noble-updates' });

    const result = verify(ubuntu.keyring, target, hello, world);

    expect(result.stderr).toBe('');
    expect(result.stdout).toBe('Verified 2 .deb files against 2 signed indexes\n');
    expect(result.status).toBe(0);
  });

  it('skips an InRelease of another release, so its .deb files fail', () => {
    const target = lists(ubuntu, packages, { name: 'jammy', codename: 'jammy' });

    const result = verify(ubuntu.keyring, target, hello);

    expect(result.stderr).toBe(
      `skipped, codename jammy is not noble: archive.example_ubuntu_dists_jammy_InRelease\nno signed index in ${target}\n`,
    );
    expect(result.status).toBe(1);
  });

  it('names its arguments when they are missing', () => {
    const result = spawnSync('bash', [SCRIPT, ubuntu.keyring, CODENAME, dir], { encoding: 'utf8' });

    expect(result.stderr).toBe(
      'usage: verify-debs.sh <keyring> <codename> <lists dir> <.deb>...\n',
    );
    expect(result.status).toBe(2);
  });
});
