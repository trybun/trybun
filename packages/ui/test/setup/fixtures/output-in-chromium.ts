import { describe, it } from 'vitest';

// A fixture of `fail-on-console.spec.ts`, run in Chromium as the story tests run (#730): each test
// but the last writes to the console, and the console check must fail exactly those with its own
// message.
describe('output in Chromium', () => {
  it('writes an error', () => {
    console.error('An error the test does not expect');
  });

  it('writes a warning', () => {
    console.warn('A warning the test does not expect');
  });

  it('starts a loop of a ResizeObserver', async () => {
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

  it('writes a message of the allowlist, formatted from its arguments', () => {
    console.error('The tag <%s> is unrecognized in this browser.', 'search');
  });
});
