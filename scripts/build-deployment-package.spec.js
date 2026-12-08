import { execFileSync } from 'node:child_process';
import {
  chmodSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';
import {
  bindMounts,
  buildDeploymentPackage,
  filesHash,
  MOUNTS_LABEL,
  packageCompose,
  serviceBindMounts,
  withMountsLabels,
} from './build-deployment-package.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const COMPOSE = `services:
  web:
    image: ghcr.io/trybun/web:\${TRYBUN_VERSION:-latest}
    build:
      # The image of the web application.
      context: .
      dockerfile: docker/web/Dockerfile

    environment:
      TRYBUN_DOMAIN: \${TRYBUN_DOMAIN}
  postgres:
    image: ghcr.io/trybun/postgres:\${TRYBUN_VERSION:-latest}
    build: docker/postgres
    volumes:
      - postgres-data:/var/lib/postgresql
  caddy:
    volumes:
      - ./docker/caddy/Caddyfile:/etc/caddy/Caddyfile:ro
      - './docker/keycloak/realm:/config/realm:ro'
`;

describe('packageCompose', () => {
  it('pins the images to the release and drops the build sections', () => {
    expect(packageCompose(COMPOSE, '1.4.0')).toBe(`services:
  web:
    image: ghcr.io/trybun/web:\${TRYBUN_VERSION:-1.4.0}

    environment:
      TRYBUN_DOMAIN: \${TRYBUN_DOMAIN}
  postgres:
    image: ghcr.io/trybun/postgres:\${TRYBUN_VERSION:-1.4.0}
    volumes:
      - postgres-data:/var/lib/postgresql
  caddy:
    volumes:
      - ./docker/caddy/Caddyfile:/etc/caddy/Caddyfile:ro
      - './docker/keycloak/realm:/config/realm:ro'
`);
  });

  it('refuses a latest image it cannot pin', () => {
    expect(() => packageCompose('    image: valkey:${VALKEY_VERSION:-latest}\n', '1.4.0')).toThrow(
      'latest',
    );
  });
});

describe('bindMounts', () => {
  it('lists the files mounted from the folder of compose.yaml', () => {
    expect(bindMounts(COMPOSE)).toEqual(['docker/caddy/Caddyfile', 'docker/keycloak/realm']);
  });
});

describe('serviceBindMounts', () => {
  it('lists the mounted files by service, also through a merge key, without the installation folder', () => {
    const compose = `x-mounts: &mounts
  volumes:
    - ./docker/shared:/shared:ro
services:
  caddy:
    volumes:
      - ./docker/caddy/Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy-data:/data
  backup:
    volumes:
      - .:/install:ro
  keycloak:
    <<: *mounts
  postgres:
    image: postgres
`;
    expect(serviceBindMounts(compose)).toEqual(
      new Map([
        ['caddy', ['docker/caddy/Caddyfile']],
        ['keycloak', ['docker/shared']],
      ]),
    );
  });

  it.each([
    ['the long syntax', '      - type: bind\n        source: ./docker/x\n        target: /x'],
    ['a path outside the package', '      - ../x:/x'],
    ['an absolute path', '      - /var/run/docker.sock:/var/run/docker.sock'],
  ])('refuses %s rather than miss a mount', (_, volume) => {
    expect(() => serviceBindMounts(`services:\n  caddy:\n    volumes:\n${volume}\n`)).toThrow(
      'caddy',
    );
  });
});

describe('filesHash', () => {
  const folder = mkdtempSync(join(tmpdir(), 'trybun-hash-'));
  afterAll(() => rmSync(folder, { recursive: true, force: true }));
  const write = (path, content) => {
    mkdirSync(dirname(join(folder, path)), { recursive: true });
    writeFileSync(join(folder, path), content);
  };
  write('theme/login/a.css', 'a');
  write('theme/login/b.css', 'b');
  write('Caddyfile', 'site');
  const before = filesHash(folder, ['theme', 'Caddyfile']);

  it('gives the same hash for the same files, in any order of the paths', () => {
    expect(before).toMatch(/^[0-9a-f]{64}$/);
    expect(filesHash(folder, ['Caddyfile', 'theme'])).toBe(before);
  });

  it.each([
    ['the content of a file in a folder', () => write('theme/login/a.css', 'A')],
    ['a new file', () => write('theme/login/c.css', '')],
    [
      'the name of a file',
      () => renameSync(join(folder, 'theme/login/b.css'), join(folder, 'theme/login/d.css')),
    ],
    ['whether a file is executable', () => chmodSync(join(folder, 'Caddyfile'), 0o755)],
  ])('changes with %s, and returns when it is undone', (_, change) => {
    const snapshot = mkdtempSync(join(tmpdir(), 'trybun-hash-copy-'));
    cpSync(folder, snapshot, { recursive: true });
    try {
      change();
      expect(filesHash(folder, ['theme', 'Caddyfile'])).not.toBe(before);
    } finally {
      rmSync(folder, { recursive: true, force: true });
      cpSync(snapshot, folder, { recursive: true });
      rmSync(snapshot, { recursive: true, force: true });
    }
    expect(filesHash(folder, ['theme', 'Caddyfile'])).toBe(before);
  });

  it('does not mix up the content of a file with the file after it', () => {
    // Without the sizes, both would be hashed as `f/a\0-\0f/b\0-\0c`.
    const two = mkdtempSync(join(tmpdir(), 'trybun-hash-two-'));
    const one = mkdtempSync(join(tmpdir(), 'trybun-hash-one-'));
    try {
      mkdirSync(join(two, 'f'));
      writeFileSync(join(two, 'f/a'), '');
      writeFileSync(join(two, 'f/b'), 'c');
      mkdirSync(join(one, 'f'));
      writeFileSync(join(one, 'f/a'), 'f/b\0-\0c');
      expect(filesHash(two, ['f'])).not.toBe(filesHash(one, ['f']));
    } finally {
      rmSync(two, { recursive: true, force: true });
      rmSync(one, { recursive: true, force: true });
    }
  });
});

describe('withMountsLabels', () => {
  const compose = `name: trybun
services:
  # The proxy.
  caddy:
    image: caddy
  keycloak: # Sign-in.
    image: keycloak
  postgres:
    image: postgres
volumes:
  caddy:
`;

  it('labels only the given services, and changes nothing else', () => {
    const labelled = withMountsLabels(
      compose,
      new Map([
        ['caddy', '0123'],
        ['keycloak', '1e5'],
      ]),
    );
    const parsed = parseYaml(labelled);
    expect(parsed.services.caddy.labels).toEqual({ [MOUNTS_LABEL]: '0123' });
    // Quoted, so a hash of digits stays a string.
    expect(parsed.services.keycloak.labels).toEqual({ [MOUNTS_LABEL]: '1e5' });
    expect(parsed.services.postgres.labels).toBeUndefined();
    expect(parsed.volumes).toEqual({ caddy: null });
    expect(labelled.split('\n').filter((line) => !compose.split('\n').includes(line))).toEqual([
      '    labels:',
      `      ${MOUNTS_LABEL}: '0123'`,
      '    labels:',
      `      ${MOUNTS_LABEL}: '1e5'`,
    ]);
  });

  it('refuses a service it would miss or whose labels it would replace', () => {
    expect(() => withMountsLabels(compose, new Map([['clamav', '0']]))).toThrow('clamav');
    const withLabels = compose.replace('    image: caddy', '    image: caddy\n    labels: [a=b]');
    expect(() => withMountsLabels(withLabels, new Map([['caddy', '0']]))).toThrow('labels');
  });
});

describe('buildDeploymentPackage', () => {
  const output = mkdtempSync(join(tmpdir(), 'trybun-package-'));
  afterAll(() => rmSync(output, { recursive: true, force: true }));

  it('packs compose.yaml with everything it mounts, .env.example, INSTALL.md and trybun (§15.4)', () => {
    const archive = buildDeploymentPackage('0.1.0', output);

    expect(archive).toBe(join(output, 'trybun-0.1.0.tar.gz'));
    const files = execFileSync('tar', ['-tzf', archive], { encoding: 'utf8' }).split('\n');
    expect(files).toEqual(
      expect.arrayContaining([
        'trybun-0.1.0/compose.yaml',
        'trybun-0.1.0/.env.example',
        'trybun-0.1.0/INSTALL.md',
        'trybun-0.1.0/trybun',
        'trybun-0.1.0/LICENSE',
        'trybun-0.1.0/docker/caddy/Caddyfile',
        'trybun-0.1.0/docker/clamav/clamd.conf',
        'trybun-0.1.0/docker/keycloak/apply-config.sh',
        'trybun-0.1.0/docker/keycloak/realm/trybun.yaml',
        'trybun-0.1.0/docker/keycloak/themes/trybun/login/theme.properties',
        'trybun-0.1.0/docker/keycloak/password-blocklists/trybun.txt',
      ]),
    );
    expect(files.filter((file) => file.includes('/dev/'))).toEqual([]);
    expect(statSync(join(output, 'trybun-0.1.0', 'trybun')).mode & 0o111).toBe(0o111);
    const compose = readFileSync(join(output, 'trybun-0.1.0', 'compose.yaml'), 'utf8');
    expect(compose).not.toMatch(/^\s*build:/m);
    expect(compose).toContain('ghcr.io/trybun/server:${TRYBUN_VERSION:-0.1.0}');
    expect(compose).not.toContain(':-latest}');
  });

  it('labels every service that mounts files with the hash of the files it ships (#690)', () => {
    buildDeploymentPackage('0.1.0', output);
    const folder = join(output, 'trybun-0.1.0');
    const compose = readFileSync(join(folder, 'compose.yaml'), 'utf8');
    const { services } = parseYaml(compose, { merge: true });
    const mounts = serviceBindMounts(compose);

    expect([...mounts.keys()].sort()).toEqual(['caddy', 'clamav', 'keycloak', 'keycloak-config']);
    for (const [service, definition] of Object.entries(services)) {
      expect(definition.labels?.[MOUNTS_LABEL], service).toBe(
        mounts.has(service) ? filesHash(folder, mounts.get(service)) : undefined,
      );
    }
    // Apart from the labels, compose.yaml is the one packageCompose makes.
    const unlabelled = parseYaml(
      packageCompose(readFileSync(join(ROOT, 'compose.yaml'), 'utf8'), '0.1.0'),
      { merge: true },
    );
    for (const definition of Object.values(services)) {
      delete definition.labels;
    }
    expect(services).toEqual(unlabelled.services);
  });

  it('refuses a tag instead of a version', () => {
    expect(() => buildDeploymentPackage('v0.1.0', output)).toThrow('Not a version');
  });
});
