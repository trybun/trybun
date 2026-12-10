import { connect } from 'node:net';
import { networkInterfaces } from 'node:os';
import { expect } from '@playwright/test';
import { test } from './test.js';

/** Whether a TCP connection to `host:port` opens within two seconds. */
function opens(host: string, port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = connect({ host, port, timeout: 2000 });
    const settle = (isOpen: boolean) => {
      socket.destroy();
      resolve(isOpen);
    };
    socket.once('connect', () => settle(true));
    socket.once('timeout', () => settle(false));
    socket.once('error', () => settle(false));
  });
}

/**
 * The API started on a host listens on the loopback only (§15.3, #601): the web application of the
 * same host calls it there, and nothing else may reach it. The check runs on the machine of the
 * tests, which is the machine of the API here; `main.ts` has no unit test, so this is what proves
 * that the address of the configuration reaches `listen`.
 */
test.describe('the API on a host', () => {
  test('answers on the loopback and on no other address of the machine', async () => {
    test.skip(test.info().project.name !== 'desktop', 'The check does not depend on the device.');
    const others = Object.values(networkInterfaces())
      .flat()
      .filter((address) => address !== undefined && !address.internal && address.family === 'IPv4')
      .map((address) => address!.address);
    test.skip(others.length === 0, 'The machine has only the loopback.');

    expect(await opens('127.0.0.1', 3001)).toBe(true);
    for (const address of others) {
      expect(await opens(address, 3001), `the API answers on ${address}`).toBe(false);
    }
  });
});
