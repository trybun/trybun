import { describe, it } from 'vitest';

// The console check in Chromium (#730), where it runs for every story test: a test that writes to
// the console unexpectedly must fail – `it.fails` passes only when it does. Its rules are tested in
// Node.js (`fail-on-console.spec.ts`); this file shows that they hold in the browser.
describe('the console check of the tests in Chromium', () => {
  it.fails('fails a test that writes an error it does not expect', () => {
    console.error('An error the test does not expect');
  });

  it.fails('fails a test that writes a warning it does not expect', () => {
    console.warn('A warning the test does not expect');
  });

  it.fails('fails a test on a loop of a ResizeObserver', async () => {
    // An element that grows whenever it is measured: the browser cannot deliver every
    // notification within the frame and reports the loop as an error event of the page.
    const element = document.createElement('div');
    document.body.append(element);
    const observer = new ResizeObserver(() => {
      element.style.height = `${element.offsetHeight + 1}px`;
    });
    observer.observe(element);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    observer.disconnect();
    element.remove();
  });

  it('formats its arguments as the console does, for the allowlist', () => {
    console.error('The tag <%s> is unrecognized in this browser.', 'search');
  });
});
