// `.github/actions/playwright/demote-mirrors.awk` (#718): the mirror list of the GitHub runners
// (runner-images `configure-apt-sources.sh`) after failed apt attempts. apt picks mirrors by
// priority, lowest first (apt-transport-mirror(1)).
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const SCRIPT = resolve(import.meta.dirname, '../.github/actions/playwright/demote-mirrors.awk');

const RUNNER_LIST = [
  'http://azure.archive.ubuntu.com/ubuntu/\tpriority:1',
  'https://archive.ubuntu.com/ubuntu/\tpriority:2',
  'https://security.ubuntu.com/ubuntu/\tpriority:3',
  '',
].join('\n');

function demote(list) {
  const result = spawnSync('awk', ['-f', SCRIPT], { input: list, encoding: 'utf8' });
  expect(result.stderr).toBe('');
  expect(result.status).toBe(0);
  return result.stdout;
}

describe('demote-mirrors.awk (#718)', () => {
  it('moves the mirror of the lowest priority behind the others', () => {
    expect(demote(RUNNER_LIST)).toBe(
      [
        'http://azure.archive.ubuntu.com/ubuntu/\tpriority:4',
        'https://archive.ubuntu.com/ubuntu/\tpriority:2',
        'https://security.ubuntu.com/ubuntu/\tpriority:3',
        '',
      ].join('\n'),
    );
  });

  it('goes through every mirror and back to the first one', () => {
    let list = RUNNER_LIST;
    for (let round = 0; round < 3; round += 1) {
      list = demote(list);
    }

    expect(list).toBe(
      [
        'http://azure.archive.ubuntu.com/ubuntu/\tpriority:4',
        'https://archive.ubuntu.com/ubuntu/\tpriority:5',
        'https://security.ubuntu.com/ubuntu/\tpriority:6',
        '',
      ].join('\n'),
    );
  });

  it('moves every mirror that shares the lowest priority, keeping other metadata', () => {
    const list = [
      'http://us-east-2.ec2.archive.ubuntu.com/ubuntu/\tpriority:1 type:deb',
      'http://azure.archive.ubuntu.com/ubuntu/\tpriority:1',
      'https://archive.ubuntu.com/ubuntu/\tpriority:2',
      '',
    ].join('\n');

    expect(demote(list)).toBe(
      [
        'http://us-east-2.ec2.archive.ubuntu.com/ubuntu/\tpriority:3 type:deb',
        'http://azure.archive.ubuntu.com/ubuntu/\tpriority:3',
        'https://archive.ubuntu.com/ubuntu/\tpriority:2',
        '',
      ].join('\n'),
    );
  });

  it('keeps a list whose mirrors share one priority or have none', () => {
    const shared = 'http://a.example/ubuntu/\tpriority:1\nhttp://b.example/ubuntu/\tpriority:1\n';
    const none = 'http://a.example/ubuntu/\nhttp://b.example/ubuntu/\n';

    expect(demote(shared)).toBe(shared);
    expect(demote(none)).toBe(none);
  });
});
