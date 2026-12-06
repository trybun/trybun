// The themes of the pinned Keycloak image (`org.keycloak.keycloak-themes-<version>.jar`), read from
// the image without starting Keycloak, for the checks of the theme `trybun` against upstream (#685,
// #694).
import { GenericContainer } from 'testcontainers';
import yauzl from 'yauzl';
import { KEYCLOAK_IMAGE } from './keycloak.js';

const THEMES_JAR_DIR = '/opt/keycloak/lib/lib/main';

/** The Keycloak version of the pinned image, e.g. `26.8.2` of `…/keycloak:26.8.2-3@sha256:…`. */
export const IMAGE_VERSION = /:(\d+\.\d+\.\d+)[-@]/.exec(KEYCLOAK_IMAGE)?.[1];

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

/**
 * The files of the themes jar of the pinned image whose paths `keep` accepts (e.g.
 * `theme/base/email/html/password-reset.ftl`), by path.
 */
export async function readThemesJar(keep: (path: string) => boolean): Promise<Map<string, Buffer>> {
  const container = await new GenericContainer(KEYCLOAK_IMAGE)
    .withEntrypoint(['sleep', 'infinity'])
    .start();
  try {
    const jar = `${THEMES_JAR_DIR}/org.keycloak.keycloak-themes-${IMAGE_VERSION}.jar`;
    const chunks: Buffer[] = [];
    for await (const chunk of await container.copyArchiveFromContainer(jar)) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const [jarFile] = untar(Buffer.concat(chunks)).values();
    if (jarFile === undefined) throw new Error(`${jar} is not in ${KEYCLOAK_IMAGE}`);
    return await unzip(jarFile, keep);
  } finally {
    await container.stop();
  }
}
