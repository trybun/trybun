import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TEST_ENV } from '../../../test/env.js';
import { InvalidConfigError, loadConfig } from './load-config.js';

describe('loadConfig', () => {
  it('returns the typed configuration with defaults', () => {
    expect(loadConfig(TEST_ENV)).toEqual({
      domain: 'trybun.example.com',
      apiHost: '127.0.0.1',
      apiPort: 3001,
      databaseUrl: 'postgresql://trybun@localhost:5432/trybun',
      valkeyUrl: 'redis://localhost:6379',
      keycloak: {
        issuer: 'https://trybun.example.com/auth/realms/trybun',
        jwksUrl: 'http://keycloak:8080/auth/realms/trybun/protocol/openid-connect/certs',
        tokenUrl: 'http://keycloak:8080/auth/realms/trybun/protocol/openid-connect/token',
        adminUrl: 'http://keycloak:8080/auth/admin/realms/trybun',
        serverClientSecret: 'server-client-secret',
      },
      storage: {
        endpoint: 'http://localhost:8333',
        bucket: 'trybun',
        folder: '',
        region: 'us-east-1',
        accessKeyId: 'trybun-test',
        secretAccessKey: 'object-storage-secret',
      },
      clamav: { host: 'localhost', port: 3310 },
      attachmentMaxSizeBytes: 25 * 1024 * 1024,
      isGithubSignInConfigured: false,
      isSmtpConfigured: false,
      isBackupStorageConfigured: false,
      defaultLanguage: 'en',
      defaultTimeZone: 'UTC',
      rateLimits: { user: 100, ip: 20 },
      logLevel: 'silent',
      workerHeartbeatFile: join(tmpdir(), 'trybun-worker.heartbeat'),
    });
  });

  it('logs at the info level by default', () => {
    expect(loadConfig({ ...TEST_ENV, TRYBUN_LOG_LEVEL: undefined }).logLevel).toBe('info');
  });

  it('takes the system default language and time zone', () => {
    const config = loadConfig({
      ...TEST_ENV,
      TRYBUN_DEFAULT_LANGUAGE: 'pl',
      TRYBUN_DEFAULT_TIME_ZONE: 'Europe/Warsaw',
    });

    expect(config).toMatchObject({ defaultLanguage: 'pl', defaultTimeZone: 'Europe/Warsaw' });
  });

  it('splits the URL of an external storage into endpoint, bucket and folder', () => {
    const config = loadConfig({
      ...TEST_ENV,
      TRYBUN_S3_URL: 'https://s3.eu-central-1.amazonaws.com/my-bucket/trybun/attachments/',
      TRYBUN_S3_REGION: 'eu-central-1',
    });

    expect(config.storage).toMatchObject({
      endpoint: 'https://s3.eu-central-1.amazonaws.com',
      bucket: 'my-bucket',
      folder: 'trybun/attachments',
      region: 'eu-central-1',
    });
  });

  it('accepts the storage URLs the backup service accepts (§15.3)', () => {
    for (const url of ['http://my_minio:9000/trybun', 'HTTPS://S3.example.com/trybun/a~b']) {
      expect(loadConfig({ ...TEST_ENV, TRYBUN_S3_URL: url }).storage.bucket).toBe('trybun');
    }
  });

  it('takes the address of clamd and the maximum attachment size', () => {
    const config = loadConfig({
      ...TEST_ENV,
      TRYBUN_CLAMAV_URL: 'tcp://clamav:3310',
      TRYBUN_ATTACHMENT_MAX_SIZE_MB: '100',
    });

    expect(config).toMatchObject({
      clamav: { host: 'clamav', port: 3310 },
      attachmentMaxSizeBytes: 100 * 1024 * 1024,
    });
  });

  it.each([
    [{ TRYBUN_GITHUB_CLIENT_ID: 'id', TRYBUN_GITHUB_CLIENT_SECRET: 'secret' }, true],
    [{ TRYBUN_GITHUB_CLIENT_ID: 'id' }, false],
    [{ TRYBUN_GITHUB_CLIENT_ID: 'id', TRYBUN_GITHUB_CLIENT_SECRET: '' }, false],
  ])('GitHub sign-in with %j is configured: %s', (env, isConfigured) => {
    expect(loadConfig({ ...TEST_ENV, ...env }).isGithubSignInConfigured).toBe(isConfigured);
  });

  it.each([
    [{ TRYBUN_SMTP_HOST: 'smtp.example.com', TRYBUN_MAIL_FROM: 'trybun@example.com' }, true],
    [{ TRYBUN_SMTP_HOST: '' }, false],
    [{}, false],
  ])('SMTP with %j is configured: %s', (env, isConfigured) => {
    expect(loadConfig({ ...TEST_ENV, ...env }).isSmtpConfigured).toBe(isConfigured);
  });

  it.each([
    [{ TRYBUN_BACKUP_S3_URL: 'https://s3.example.com/backups' }, true],
    [{ TRYBUN_BACKUP_S3_URL: '' }, false],
    [{}, false],
  ])('the backup storage with %j is configured: %s', (env, isConfigured) => {
    expect(loadConfig({ ...TEST_ENV, ...env }).isBackupStorageConfigured).toBe(isConfigured);
  });

  it.each(['0.0.0.0', '127.0.0.1', '::1', '192.0.2.10'])(
    'takes the address %s the API listens on',
    (address) => {
      expect(loadConfig({ ...TEST_ENV, TRYBUN_API_HOST: address }).apiHost).toBe(address);
    },
  );

  it('takes :: as every interface, for which no address is passed to listen', () => {
    // Node then also listens on IPv4, and on IPv4 alone where the kernel has no IPv6.
    expect(loadConfig({ ...TEST_ENV, TRYBUN_API_HOST: '::' }).apiHost).toBeUndefined();
  });

  it.each(['localhost', '', '[::]', ' 127.0.0.1', '192.168.1.256', 'fe80::1%eth0'])(
    'refuses %j as the address of the API and says what is expected',
    (address) => {
      expect(() => loadConfig({ ...TEST_ENV, TRYBUN_API_HOST: address })).toThrow(
        /TRYBUN_API_HOST: Must be an IPv4 or IPv6 address without brackets/,
      );
    },
  );

  it('takes the issuer from the public URL of Keycloak when it is set', () => {
    const config = loadConfig({
      ...TEST_ENV,
      TRYBUN_KEYCLOAK_PUBLIC_URL: 'http://localhost:8080/auth',
    });

    expect(config.keycloak.issuer).toBe('http://localhost:8080/auth/realms/trybun');
  });

  it.each([
    [{}, 'TRYBUN_DOMAIN'],
    [{ ...TEST_ENV, TRYBUN_DOMAIN: 'not a host name' }, 'TRYBUN_DOMAIN'],
    [{ ...TEST_ENV, TRYBUN_API_PORT: '70000' }, 'TRYBUN_API_PORT'],
    [{ ...TEST_ENV, DATABASE_URL: undefined }, 'DATABASE_URL'],
    [{ ...TEST_ENV, DATABASE_URL: 'mysql://localhost/trybun' }, 'DATABASE_URL'],
    [{ ...TEST_ENV, TRYBUN_VALKEY_URL: 'http://localhost:6379' }, 'TRYBUN_VALKEY_URL'],
    [{ ...TEST_ENV, TRYBUN_KEYCLOAK_URL: undefined }, 'TRYBUN_KEYCLOAK_URL'],
    [{ ...TEST_ENV, TRYBUN_KEYCLOAK_PUBLIC_URL: 'keycloak' }, 'TRYBUN_KEYCLOAK_PUBLIC_URL'],
    [{ ...TEST_ENV, TRYBUN_DEFAULT_LANGUAGE: 'de' }, 'TRYBUN_DEFAULT_LANGUAGE'],
    [{ ...TEST_ENV, TRYBUN_DEFAULT_TIME_ZONE: 'Mars/Olympus' }, 'TRYBUN_DEFAULT_TIME_ZONE'],
    [{ ...TEST_ENV, TRYBUN_LOG_LEVEL: 'verbose' }, 'TRYBUN_LOG_LEVEL'],
    [
      { ...TEST_ENV, TRYBUN_KEYCLOAK_SERVER_CLIENT_SECRET: undefined },
      'TRYBUN_KEYCLOAK_SERVER_CLIENT_SECRET',
    ],
    [{ ...TEST_ENV, TRYBUN_SMTP_HOST: 'smtp.example.com' }, 'TRYBUN_MAIL_FROM'],
    [{ ...TEST_ENV, TRYBUN_S3_URL: 'ftp://s3.example.com/trybun' }, 'TRYBUN_S3_URL'],
    [{ ...TEST_ENV, TRYBUN_S3_URL: 'https://s3.example.com' }, 'TRYBUN_S3_URL'],
    [{ ...TEST_ENV, TRYBUN_S3_URL: 'https://s3.example.com/My_Bucket' }, 'TRYBUN_S3_URL'],
    [{ ...TEST_ENV, TRYBUN_S3_URL: 'https://key:secret@s3.example.com/trybun' }, 'TRYBUN_S3_URL'],
    [{ ...TEST_ENV, TRYBUN_S3_URL: 'https://s3.example.com/trybun/a/../b' }, 'TRYBUN_S3_URL'],
    [{ ...TEST_ENV, TRYBUN_S3_URL: 'https://s3.example.com/trybun/%2e%2e/b' }, 'TRYBUN_S3_URL'],
    [{ ...TEST_ENV, TRYBUN_S3_URL: 'https://s3.example.com/trybun/files(1)' }, 'TRYBUN_S3_URL'],
    [{ ...TEST_ENV, TRYBUN_S3_ACCESS_KEY_ID: undefined }, 'TRYBUN_S3_ACCESS_KEY_ID'],
    [{ ...TEST_ENV, TRYBUN_S3_SECRET_ACCESS_KEY: '' }, 'TRYBUN_S3_SECRET_ACCESS_KEY'],
    [{ ...TEST_ENV, TRYBUN_S3_REGION: '' }, 'TRYBUN_S3_REGION'],
    [{ ...TEST_ENV, TRYBUN_CLAMAV_URL: 'http://clamav:3310' }, 'TRYBUN_CLAMAV_URL'],
    [{ ...TEST_ENV, TRYBUN_CLAMAV_URL: 'tcp://clamav' }, 'TRYBUN_CLAMAV_URL'],
    [{ ...TEST_ENV, TRYBUN_ATTACHMENT_MAX_SIZE_MB: '0' }, 'TRYBUN_ATTACHMENT_MAX_SIZE_MB'],
    [{ ...TEST_ENV, TRYBUN_ATTACHMENT_MAX_SIZE_MB: '101' }, 'TRYBUN_ATTACHMENT_MAX_SIZE_MB'],
    [{ ...TEST_ENV, TRYBUN_ATTACHMENT_MAX_SIZE_MB: '2.5' }, 'TRYBUN_ATTACHMENT_MAX_SIZE_MB'],
  ])('rejects %j naming %s', (env, variable) => {
    expect(() => loadConfig(env)).toThrow(InvalidConfigError);
    expect(() => loadConfig(env)).toThrow(new RegExp(`^Invalid configuration[^]*  ${variable}: `));
  });
});
