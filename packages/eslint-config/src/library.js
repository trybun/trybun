// Lint configuration of the shared packages (§14.6).
import { base, packageBoundaries } from './base.js';

/** @param {{ allowedPackages?: string[] }} [options] */
export function library({ allowedPackages = [] } = {}) {
  return [
    ...base,
    packageBoundaries(allowedPackages),
    {
      name: 'trybun/console-check',
      // The console check of the unit and component tests replaces the methods of the console it
      // watches, and its own tests and their fixture write to it (#730).
      files: ['test/setup/fail-on-console*.ts', 'test/setup/fixtures/**'],
      rules: { 'no-console': 'off' },
    },
  ];
}
