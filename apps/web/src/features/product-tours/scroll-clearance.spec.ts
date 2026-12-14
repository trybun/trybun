// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { scrollClearanceOf } from './product-tour.js';

describe('scrollClearanceOf', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('style');
    document.body.replaceChildren();
  });

  it('adds the scroll padding of the page, which keeps the bars of the shell clear, to the margins of the target', () => {
    document.documentElement.style.scrollPaddingTop = '56px';
    document.documentElement.style.scrollPaddingBottom = '57px';
    const target = document.createElement('button');
    target.style.scrollMarginTop = '16px';
    target.style.scrollMarginBottom = '16px';
    document.body.append(target);

    expect(scrollClearanceOf(target)).toEqual({ top: 72, bottom: 73 });
  });

  it('is the margins of the target alone on a page without bars', () => {
    const target = document.createElement('button');
    target.style.scrollMarginTop = '16px';
    document.body.append(target);

    expect(scrollClearanceOf(target)).toEqual({ top: 16, bottom: 0 });
  });
});
