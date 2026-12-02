/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** The theme of the story tests: `light` or `dark` (vitest.config.ts). */
  readonly STORYBOOK_THEME?: 'light' | 'dark';
  /** Set in the story tests that run in forced colours (vitest.config.ts). */
  readonly STORYBOOK_FORCED_COLOURS?: boolean;
  /** Set in the story tests that run with a touch screen (vitest.config.ts). */
  readonly STORYBOOK_TOUCH?: boolean;
}
