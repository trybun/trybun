/**
 * The check of the story tests that run in forced colours (the contrast themes of Windows), which
 * remove box shadows and backgrounds – the ring of the focus indicator and the highlight of an
 * item. An outline stands in for both there (§13.4, §18.6, #610).
 *
 * Only Chromium renders the forced colours that Playwright emulates, and there
 * `getComputedStyle` returns the forced values.
 */

/** Whether this run of the story tests is the one in forced colours (vitest.config.ts). */
export const IS_FORCED_COLOURS = Boolean(import.meta.env.STORYBOOK_FORCED_COLOURS);

/**
 * Parts that have an outline at rest on purpose: `[data-tour-highlighted]` carries the ring of
 * the product tour, which is an outline in every mode; `[data-slot="skeleton"]` is a shape of a
 * loading page, drawn as an outline where forced colours remove its background.
 */
const OUTLINED_AT_REST = '[data-tour-highlighted], [data-slot="skeleton"]';

/** What can be a stop of the Tab key; whether it is one is read from `tabIndex`. */
const FOCUSABLE =
  'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable="true"]';

/** The outline of an element or of its `::after`, whichever draws one. */
interface Outline {
  colour: string;
  /** How far the outer edge of the outline is from the border box; negative when inside. */
  reach: number;
}

function outlineOf(element: Element): Outline | undefined {
  for (const pseudo of [undefined, '::after']) {
    const style = getComputedStyle(element, pseudo);
    // A pseudo-element without content has no box, though its style can still be read.
    const hasBox = pseudo === undefined || style.content !== 'none';
    if (hasBox && style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0) {
      return {
        colour: style.outlineColor,
        reach: parseFloat(style.outlineOffset) + parseFloat(style.outlineWidth),
      };
    }
  }
  return undefined;
}

/**
 * A colour as the browser computes it, here the system colours of the forced palette – also for
 * the test of a story that expects one of them (`Highlight`).
 */
export function computed(colour: string): string {
  const probe = document.createElement('div');
  probe.style.color = colour;
  document.body.append(probe);
  const value = getComputedStyle(probe).color;
  probe.remove();
  return value;
}

function describe(element: Element): string {
  const slot = element.getAttribute('data-slot');
  const text = (element.getAttribute('aria-label') ?? element.textContent ?? '')
    .trim()
    .slice(0, 40);
  return `<${element.tagName.toLowerCase()}${slot ? ` data-slot="${slot}"` : ''}> "${text}"`;
}

function isVisible(element: Element): boolean {
  return element.getClientRects().length > 0 && getComputedStyle(element).visibility === 'visible';
}

/**
 * The ancestor that cuts the outline of an element off, if one does: a box that clips or scrolls
 * its content and whose edge the outline crosses. The focus scrolls an element into view only
 * up to its border box, so an outline around an item at the edge of a scrolling list is cut off
 * unless it is drawn inside the item.
 */
function clippingAncestor(element: Element, reach: number): Element | undefined {
  const box = element.getBoundingClientRect();
  // The overflow of the body belongs to the viewport, which scrolls and is no edge of this kind.
  for (
    let parent = element.parentElement;
    parent && parent !== document.body;
    parent = parent.parentElement
  ) {
    const style = getComputedStyle(parent);
    const isClippingX = style.overflowX !== 'visible';
    const isClippingY = style.overflowY !== 'visible';
    if (!isClippingX && !isClippingY) {
      continue;
    }
    const edge = parent.getBoundingClientRect();
    // Half a pixel of tolerance for boxes at fractions of a pixel.
    const isCutX = box.left - reach < edge.left - 0.5 || box.right + reach > edge.right + 0.5;
    const isCutY = box.top - reach < edge.top - 0.5 || box.bottom + reach > edge.bottom + 0.5;
    if ((isClippingX && isCutX) || (isClippingY && isCutY)) {
      return parent;
    }
  }
  return undefined;
}

class Findings {
  private readonly lines = new Set<string>();
  private readonly highlight = computed('Highlight');

  constructor() {
    // A colour that is written must not come back: otherwise nothing is forced, nothing proven.
    if (computed('rgb(255, 0, 0)') === 'rgb(255, 0, 0)') {
      throw new Error('The colours are not forced: this check proves nothing.');
    }
  }

  /** What shows the focus or the highlight: outlined, in the colour of the selection, whole. */
  expectIndicator(element: Element, what: string): void {
    const outline = outlineOf(element);
    if (!outline) {
      this.lines.add(`No ${what}: ${describe(element)}`);
      return;
    }
    if (outline.colour !== this.highlight) {
      this.lines.add(`The ${what} is not in the colour of the selection: ${describe(element)}`);
    }
    const parent = clippingAncestor(element, outline.reach);
    if (parent) {
      this.lines.add(`The ${what} is cut off by ${describe(parent)}: ${describe(element)}`);
    }
  }

  /** Nothing but the focused element and the highlighted items has an outline. */
  expectRest(): void {
    for (const element of document.body.querySelectorAll('*')) {
      if (!isVisible(element)) {
        continue;
      }
      if (element.parentElement?.closest('[data-highlighted]')) {
        // A part of a highlighted item, which Base UI gives the attribute of its item.
        continue;
      }
      if (element.hasAttribute('data-highlighted')) {
        this.expectIndicator(element, 'mark of the highlighted item');
      } else if (
        element !== document.activeElement &&
        !element.matches(OUTLINED_AT_REST) &&
        outlineOf(element)
      ) {
        this.lines.add(`An outline at rest: ${describe(element)}`);
      }
    }
  }

  /**
   * The element that has the focus. A stop of the Tab key always shows it. An element that only
   * a script can focus shows it too, unless it says that it does not (`focus-unmarked`: a
   * heading, the popup of a dialog or of a menu).
   */
  expectFocus(element: Element): void {
    if (element === document.body || element.hasAttribute('data-base-ui-focus-guard')) {
      return;
    }
    const isStop = element instanceof HTMLElement && element.tabIndex >= 0;
    if (!isStop && element.classList.contains('focus-unmarked')) {
      return;
    }
    if (!element.matches(':focus-visible')) {
      this.lines.add(`The focus is not a visible one (:focus-visible): ${describe(element)}`);
      return;
    }
    this.expectIndicator(element, 'focus indicator');
  }

  throwIfAny(): void {
    if (this.lines.size > 0) {
      throw new Error(`Forced colours:\n${[...this.lines].join('\n')}`);
    }
  }
}

/**
 * For the test of a story that moves the focus or the highlight step by step: checks the state
 * of this moment, as the check after the story sees only the last one. Does nothing outside the
 * run in forced colours.
 */
export function checkForcedColoursNow(): void {
  if (!IS_FORCED_COLOURS) {
    return;
  }
  const findings = new Findings();
  findings.expectRest();
  if (document.activeElement) {
    findings.expectFocus(document.activeElement);
  }
  findings.throwIfAny();
}

/**
 * For the test of a story about an element that only a script can focus and that shows the
 * focus – the error of a form: the check after the story trusts such an element when it says it
 * shows none, so its story says that it does. Does nothing outside the run in forced colours.
 */
export function expectFocusIndicatorInForcedColours(element: Element): void {
  if (!IS_FORCED_COLOURS) {
    return;
  }
  const findings = new Findings();
  findings.expectIndicator(element, 'focus indicator');
  findings.throwIfAny();
}

/**
 * The check of every story, after its own test: nothing has an outline at rest, where it would
 * look like the focus; the highlighted item of a menu or a list has one; and so has the element
 * that has the focus, and then every stop of the Tab key on the page, each focused in turn – on
 * itself or on its `::after`, in the colour of the system for the selection, and not cut off.
 *
 * The stops are focused by script, not reached with the Tab key: the walk of a key ends at a
 * popup that traps the focus and never sees what stands before the element it starts from. They
 * are the links, the controls and the elements with a `tabindex` – not a box that the browser
 * makes a stop only because it scrolls. What cannot take the focus – behind a modal dialog,
 * disabled – is not a stop. An indicator counts when it is there, not when it can be seen: an
 * outline on a hidden or empty box passes (#628).
 */
export function checkForcedColours(): void {
  const findings = new Findings();
  findings.expectRest();
  if (document.activeElement) {
    findings.expectFocus(document.activeElement);
  }
  const stops = [...document.body.querySelectorAll(FOCUSABLE)].filter(
    (element): element is HTMLElement =>
      element instanceof HTMLElement &&
      element.tabIndex >= 0 &&
      !element.hasAttribute('data-base-ui-focus-guard'),
  );
  for (const stop of stops) {
    if (!isVisible(stop)) {
      continue;
    }
    stop.focus();
    if (document.activeElement === stop) {
      findings.expectFocus(stop);
    }
  }
  findings.throwIfAny();
}
