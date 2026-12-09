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
  composeModel,
  dockerEnv,
  filesHash,
  MOUNTS_LABEL,
  packageCompose,
  serviceBindMounts,
  withMountsLabels,
} from './build-deployment-package.js';
import { COMMAND_TIMEOUT, runCommand } from './run-command.js';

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

/**
 * The timeout of a test that runs `docker compose config` (`composeModel`): it starts a process,
 * whose first, cold start took 5.9 s in CI with coverage, over Vitest's default of 5 s. It is the
 * limit of the whole test, 10 s above that of one call, so a call that hangs within the first
 * 10 s of the test fails with its own message (naming the call) rather than the test's.
 */
const DOCKER_TIMEOUT = COMMAND_TIMEOUT + 10_000;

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

describe('bindMounts', { timeout: DOCKER_TIMEOUT }, () => {
  it('lists the files mounted from the folder of compose.yaml', async () => {
    expect(bindMounts(await composeModel(COMPOSE))).toEqual([
      'docker/caddy/Caddyfile',
      'docker/keycloak/realm',
    ]);
  });
});

describe('serviceBindMounts', { timeout: DOCKER_TIMEOUT }, () => {
  const mountsOf = async (volumes, rest = '') =>
    serviceBindMounts(
      await composeModel(
        `services:\n  caddy:\n    image: caddy\n    volumes:\n${volumes}\n${rest}`,
      ),
    );

  it('lists the mounted files by service, also through a merge key, without the installation folder', async () => {
    const compose = `x-mounts: &mounts
  volumes:
    - ./docker/shared:/shared:ro
services:
  caddy:
    image: caddy
    volumes:
      - ./docker/caddy/Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy-data:/data
      - type: bind
        source: ./docker/caddy/sites/
        target: /sites
  backup:
    image: backup
    volumes:
      - .:/install:ro
  keycloak:
    <<: *mounts
    image: keycloak
    profiles: [sign-in]
  postgres:
    image: postgres
`;
    expect(serviceBindMounts(await composeModel(compose))).toEqual(
      new Map([
        ['caddy', ['docker/caddy/Caddyfile', 'docker/caddy/sites']],
        ['keycloak', ['docker/shared']],
      ]),
    );
  });

  it.each([
    ['a path out of the package', '      - ./../x:/x'],
    ['a path into the package and out again', '      - ./docker/../../x:/x'],
    ['a parent folder', '      - ../x:/x'],
    ['an absolute path', '      - /var/run/docker.sock:/var/run/docker.sock'],
    ['the home folder', '      - ~/x:/x'],
    ['a variable, which may name a path', "      - '${CONF:-./x}:/x'"],
  ])('refuses %s rather than miss a mount', async (_, volume) => {
    await expect(mountsOf(volume)).rejects.toThrow('caddy');
  });

  it('refuses a volume on a folder of the host, which Compose mounts like a bind mount', async () => {
    await expect(
      mountsOf(
        '      - conf:/conf',
        'volumes:\n  conf:\n    driver_opts: {type: none, o: bind, device: ./docker/x}\n',
      ),
    ).rejects.toThrow('./docker/x');
  });

  it('asks for ./ before a path in the package', async () => {
    await expect(
      mountsOf('      - type: bind\n        source: docker/x\n        target: /x'),
    ).rejects.toThrow('start the bind mount docker/x with ./');
  });

  it('gives Docker only what reaches the engine', () => {
    const saved = { ...process.env };
    process.env.COMPOSE_PROFILES = 'x';
    process.env.TRYBUN_S3_ACCESS_KEY_ID = 'x';
    try {
      expect(
        Object.keys(dockerEnv()).filter((name) => !/^(PATH|HOME|DOCKER_.*)$/.test(name)),
      ).toEqual([]);
      expect(dockerEnv().PATH).toBe(process.env.PATH);
    } finally {
      process.env = saved;
    }
  });

  it.each(['configs', 'secrets'])(
    'refuses %s, which Compose also mounts from files',
    async (key) => {
      await expect(
        mountsOf('      - caddy-data:/data', `${key}:\n  site:\n    file: ./site\n`),
      ).rejects.toThrow(key);
    },
  );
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

describe('withMountsLabels', { timeout: DOCKER_TIMEOUT }, () => {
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

  it('labels only the given services, and changes nothing else', async () => {
    const labelled = await withMountsLabels(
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

  it('labels a service after a comment in the first column and a comment after services:', async () => {
    const commented = compose
      .replace('services:\n', 'services: # The containers.\n')
      .replace('  # The proxy.\n', '# The proxy.\n');
    const parsed = parseYaml(await withMountsLabels(commented, new Map([['caddy', '0']])));
    expect(parsed.services.caddy.labels).toEqual({ [MOUNTS_LABEL]: '0' });
  });

  it.each([
    ['a quoted key', (text) => text.replace('  caddy:\n', "  'caddy':\n")],
    [
      'a flow mapping',
      (text) => text.replace('  caddy:\n    image: caddy\n', '  caddy: {image: caddy}\n'),
    ],
    [
      'four spaces',
      (text) => text.replaceAll('\n  ', '\n    ').replaceAll('\n    image', '\n        image'),
    ],
  ])('fails rather than leave a service without its label: %s', async (_, change) => {
    await expect(withMountsLabels(change(compose), new Map([['caddy', '0']]))).rejects.toThrow(
      'caddy',
    );
  });

  it('refuses a service it would miss or whose labels it would replace', async () => {
    await expect(withMountsLabels(compose, new Map([['clamav', '0']]))).rejects.toThrow('clamav');
    const withLabels = compose.replace('    image: caddy', '    image: caddy\n    labels: [a=b]');
    await expect(withMountsLabels(withLabels, new Map([['caddy', '0']]))).rejects.toThrow('labels');
    // Labels of a merge key would be replaced by the inserted ones without a word.
    const merged = `x-labels: &labels\n  labels: [a=b]\n${compose.replace('    image: caddy', '    <<: *labels\n    image: caddy')}`;
    await expect(withMountsLabels(merged, new Map([['caddy', '0']]))).rejects.toThrow('has labels');
  });
});

describe('buildDeploymentPackage', { timeout: DOCKER_TIMEOUT }, () => {
  const output = mkdtempSync(join(tmpdir(), 'trybun-package-'));
  afterAll(() => rmSync(output, { recursive: true, force: true }));

  it('packs compose.yaml with everything it mounts, .env.example, INSTALL.md and trybun (§15.4)', async () => {
    const archive = await buildDeploymentPackage('0.1.0', output);

    expect(archive).toBe(join(output, 'trybun-0.1.0.tar.gz'));
    const files = (await runCommand('tar', ['-tzf', archive])).split('\n');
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

  it('labels every service that mounts files with the hash of the files it ships (#690)', async () => {
    await buildDeploymentPackage('0.1.0', output);
    const folder = join(output, 'trybun-0.1.0');
    const compose = readFileSync(join(folder, 'compose.yaml'), 'utf8');
    const { services } = parseYaml(compose, { merge: true });
    const mounts = serviceBindMounts(await composeModel(compose));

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

  it.each([
    ['docker/keycloak/themes/trybun/login/messages/messages_en.properties', 'keycloak'],
    ['docker/caddy/Caddyfile', 'caddy'],
  ])(
    'makes an update that changes only %s recreate only %s (#690, §15.7)',
    async (file, service) => {
      // Two packages of the same version that differ only in one mounted file, swapped into one
      // folder as `./trybun update` does; Compose recreates a service whose configuration hash
      // changes.
      const root = mkdtempSync(join(tmpdir(), 'trybun-root-'));
      const install = mkdtempSync(join(tmpdir(), 'trybun-install-'));
      try {
        for (const path of ['compose.yaml', '.env.example', 'LICENSE', 'deploy', 'docker']) {
          cpSync(join(ROOT, path), join(root, path), { recursive: true });
        }
        await buildDeploymentPackage('0.1.0', join(root, 'old'), root);
        writeFileSync(join(root, file), `${readFileSync(join(root, file), 'utf8')}\n# changed\n`);
        await buildDeploymentPackage('0.1.0', join(root, 'new'), root);
        cpSync(join(root, 'old', 'trybun-0.1.0'), install, { recursive: true });
        const settings = readFileSync(join(install, '.env.example'), 'utf8')
          .split('\n')
          .filter((line) => /^[A-Z][A-Z0-9_]*=/.test(line))
          .map((line) => line.replace(/=.*/, '=x'));
        writeFileSync(
          join(install, '.env'),
          [...settings, 'COMPOSE_PROFILES=seaweedfs,clamav', ''].join('\n'),
        );
        const configHashes = async () =>
          (
            await runCommand('docker', ['compose', 'config', '--hash', '*'], {
              cwd: install,
              env: dockerEnv(),
            })
          )
            .trim()
            .split('\n')
            .sort();
        const before = await configHashes();
        for (const name of ['compose.yaml', 'docker']) {
          renameSync(join(install, name), join(install, `${name}.previous`));
          renameSync(join(root, 'new', 'trybun-0.1.0', name), join(install, name));
          rmSync(join(install, `${name}.previous`), { recursive: true, force: true });
        }
        const after = await configHashes();

        expect(before).toHaveLength(12);
        expect(
          after.filter((line) => !before.includes(line)).map((line) => line.split(' ')[0]),
        ).toEqual([service]);
      } finally {
        rmSync(root, { recursive: true, force: true });
        rmSync(install, { recursive: true, force: true });
      }
    },
    60_000,
  );

  it('refuses a tag instead of a version', async () => {
    await expect(buildDeploymentPackage('v0.1.0', output)).rejects.toThrow('Not a version');
  });
});
