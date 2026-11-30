import type { StoryContext } from '@storybook/react-vite';

/**
 * Parts that have an outline at rest on purpose. `[data-tour-highlighted]` carries the ring of the
 * guided tour, which is an outline in every mode.
 */
const OUTLINED_AT_REST = '[data-tour-highlighted]';

/** The most elements a story is walked through with the Tab key. */
const MOST_STOPS = 40;

/** The style of the outline of an element or of its `::after`, whichever has one. */
function outlineOf(element: Element): CSSStyleDeclaration | undefined {
  return [getComputedStyle(element), getComputedStyle(element, '::after')].find(
    (style) => style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0,
  );
}

/** A colour as the browser computes it, here the system colours of the forced palette. */
function computed(colour: string): string {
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

/**
 * The check of every story in forced colours (Windows contrast themes), which remove box shadows
 * and backgrounds – the ring of the focus indicator and the highlight of an item (§13.4, #610):
 * nothing has an outline at rest, where it would look like the focus; the highlighted item of a
 * menu or a list has one; and so has everything the Tab key reaches, on itself or on its
 * `::after` – in the colour of the system for the selection.
 */
export async function checkForcedColours({ userEvent }: StoryContext): Promise<void> {
  // A colour that is written must not come back: otherwise nothing is forced and nothing is proven.
  if (computed('rgb(255, 0, 0)') === 'rgb(255, 0, 0)') {
    throw new Error('The colours are not forced: this check proves nothing.');
  }
  const highlight = computed('Highlight');
  const failures: string[] = [];
  const expectIndicator = (element: Element, what: string) => {
    const outline = outlineOf(element);
    if (!outline) {
      failures.push(`No ${what}: ${describe(element)}`);
    } else if (outline.outlineColor !== highlight) {
      failures.push(`The ${what} is not in the colour of the selection: ${describe(element)}`);
    }
  };
  for (const element of document.body.querySelectorAll('*')) {
    if (element.getClientRects().length === 0) {
      continue;
    }
    if (element.hasAttribute('data-highlighted')) {
      expectIndicator(element, 'mark of the highlighted item');
    } else if (
      element !== document.activeElement &&
      !element.matches(OUTLINED_AT_REST) &&
      outlineOf(element)
    ) {
      failures.push(`An outline at rest: ${describe(element)}`);
    }
  }
  const seen = new Set<Element>();
  for (let stop = 0; stop < MOST_STOPS; stop += 1) {
    await userEvent.tab();
    const element = document.activeElement;
    if (!element || element === document.body || seen.has(element)) {
      break;
    }
    seen.add(element);
    // Not a stop of the Tab key: a guard of a popup, which hands the focus on, or a container
    // that a popup focused by script while it opened and that shows no indicator on purpose.
    if (
      element.hasAttribute('data-base-ui-focus-guard') ||
      (element instanceof HTMLElement && element.tabIndex < 0)
    ) {
      continue;
    }
    if (!element.matches(':focus-visible')) {
      failures.push(`The Tab key did not give a visible focus: ${describe(element)}`);
    } else {
      expectIndicator(element, 'focus indicator');
    }
  }
  if (failures.length > 0) {
    throw new Error(`Forced colours:\n${[...new Set(failures)].join('\n')}`);
  }
}
