// The templates the login theme `trybun` copies from Keycloak (#694) against the templates of the
// pinned image. A copy names the upstream template, its Keycloak version and its sha256, and so
// does each other template it copies from (a macro). An upgrade that changes one fails here, so
// its changes are merged into the copy instead of being silently left out. The image is only
// read, Keycloak is not started.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { GenericContainer, type StartedTestContainer } from 'testcontainers';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import yauzl from 'yauzl';
import { KEYCLOAK_IMAGE } from './keycloak.js';

const THEME_DIR = join(import.meta.dirname, '../../../../docker/keycloak/themes/trybun/login');
const THEMES_JAR_DIR = '/opt/keycloak/lib/lib/main';
/** The leading comment of a copy: the template it copies first, then any other it copies from. */
const LEADING_COMMENT = /^<#--([\s\S]*?)-->/;
const UPSTREAM =
  /(keycloak\.v2\/login\/[\w.-]+\.ftl) of Keycloak (\d+\.\d+\.\d+)\s*\(upstream sha256 ([0-9a-f]{64})\)/g;

/** The Keycloak version of the pinned image, e.g. `26.8.2` of `…/keycloak:26.8.2-3@sha256:…`. */
const IMAGE_VERSION = /:(\d+\.\d+\.\d+)[-@]/.exec(KEYCLOAK_IMAGE)?.[1];

/** The files of a tar archive (as `docker cp` writes it) by name; other entries are skipped. */
function untar(archive: Buffer): Map<string, Buffer> {
  const files = new Map<string, Buffer>();
  let offset = 0;
  while (offset + 512 <= archive.length && archive[offset] !== 0) {
    const header = archive.subarray(offset, offset + 512);
    const name = header.subarray(0, 100).toString('utf8').replace(/\0.*$/s, '');
    const size = Number.parseInt(header.subarray(124, 136).toString('ascii').trim(), 8);
    const type = String.fromCharCode(header[156] ?? 0);
    const start = offset + 512;
    if (type === '0' || type === '\0') files.set(name, archive.subarray(start, start + size));
    offset = start + Math.ceil(size / 512) * 512;
  }
  return files;
}

/** The entries of a ZIP archive (a jar) whose names `keep` accepts, by name. */
async function unzip(
  archive: Buffer,
  keep: (name: string) => boolean,
): Promise<Map<string, Buffer>> {
  const zip = await new Promise<yauzl.ZipFile>((resolve, reject) => {
    yauzl.fromBuffer(archive, { lazyEntries: true }, (error, file) =>
      error ? reject(error) : resolve(file),
    );
  });
  const files = new Map<string, Buffer>();
  return new Promise((resolve, reject) => {
    zip.on('error', reject);
    zip.on('end', () => resolve(files));
    zip.on('entry', (entry: yauzl.Entry) => {
      if (!keep(entry.fileName)) {
        zip.readEntry();
        return;
      }
      zip.openReadStream(entry, (error, stream) => {
        if (error) {
          reject(error);
          return;
        }
        const chunks: Buffer[] = [];
        stream.on('data', (chunk: Buffer) => chunks.push(chunk));
        stream.on('error', reject);
        stream.on('end', () => {
          files.set(entry.fileName, Buffer.concat(chunks));
          zip.readEntry();
        });
      });
    });
    zip.readEntry();
  });
}

describe('Copied templates of the login theme', () => {
  let container: StartedTestContainer;
  let upstream: Map<string, Buffer>;

  beforeAll(async () => {
    container = await new GenericContainer(KEYCLOAK_IMAGE)
      .withEntrypoint(['sleep', 'infinity'])
      .start();
    const jar = `${THEMES_JAR_DIR}/org.keycloak.keycloak-themes-${IMAGE_VERSION}.jar`;
    const chunks: Buffer[] = [];
    for await (const chunk of await container.copyArchiveFromContainer(jar)) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const [jarFile] = untar(Buffer.concat(chunks)).values();
    if (jarFile === undefined) throw new Error(`${jar} is not in ${KEYCLOAK_IMAGE}`);
    upstream = await unzip(jarFile, (name) => name.endsWith('.ftl'));
  }, 180_000);

  afterAll(async () => {
    await container?.stop();
  });

  const copies = readdirSync(THEME_DIR).filter((file) => file.endsWith('.ftl'));

  it('has copies to check', () => {
    expect(IMAGE_VERSION).toBeDefined();
    expect(copies).not.toHaveLength(0);
  });

  it.each(copies)('%s copies templates of the pinned Keycloak unchanged upstream', (file) => {
    const comment = LEADING_COMMENT.exec(readFileSync(join(THEME_DIR, file), 'utf8'))?.[1] ?? '';
    const sources = [...comment.matchAll(UPSTREAM)].map(([, path, version, sha256]) => ({
      path: path ?? '',
      version,
      sha256,
    }));
    expect(sources[0]?.path, `${file} must start with the "Copy of …" comment`).toBe(
      `keycloak.v2/login/${file}`,
    );
    for (const { path, version, sha256 } of sources) {
      expect(version, `${path}: the Keycloak version of the pinned image`).toBe(IMAGE_VERSION);
      const template = upstream.get(`theme/${path}`);
      expect(template, `${path} is not in the themes of ${IMAGE_VERSION}`).toBeDefined();
      expect(
        createHash('sha256')
          .update(template ?? Buffer.alloc(0))
          .digest('hex'),
        `${path} changed upstream: merge its changes into ${file}, then update its header`,
      ).toBe(sha256);
    }
  });
});
