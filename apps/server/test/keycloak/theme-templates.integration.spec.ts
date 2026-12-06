// The templates the login theme `trybun` copies from Keycloak (#694) against the templates of the
// pinned image. A copy names the upstream template, its Keycloak version and its sha256, and so
// does each other template it copies from (a macro). An upgrade that changes one fails here, so
// its changes are merged into the copy instead of being silently left out. The image is only
// read, Keycloak is not started.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { IMAGE_VERSION, readThemesJar } from './themes-jar.js';

const THEME_DIR = join(import.meta.dirname, '../../../../docker/keycloak/themes/trybun/login');
/** The leading comment of a copy: the template it copies first, then any other it copies from. */
const LEADING_COMMENT = /^<#--([\s\S]*?)-->/;
const UPSTREAM =
  /(keycloak\.v2\/login\/[\w.-]+\.ftl) of Keycloak (\d+\.\d+\.\d+)\s*\(upstream sha256 ([0-9a-f]{64})\)/g;

describe('Copied templates of the login theme', () => {
  let upstream: Map<string, Buffer>;

  beforeAll(async () => {
    upstream = await readThemesJar((path) => path.endsWith('.ftl'));
  }, 180_000);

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
