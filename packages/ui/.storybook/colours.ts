// Colour helpers for the story tests: the computed value of a token, the WCAG 2 contrast ratio and
// the colour an element is seen on.

/** The computed `rgb()` value of a colour token, for comparing with computed styles. */
export function tokenColor(token: string): string {
  const probe = document.createElement('span');
  probe.style.color = `var(${token})`;
  document.body.append(probe);
  const color = getComputedStyle(probe).color;
  probe.remove();
  return color;
}

// The relative luminance of WCAG 2 for an opaque computed `rgb(r, g, b)` value.
function luminance(rgb: string): number {
  const channels = rgb.match(/\d+(?:\.\d+)?/g);
  if (!channels || channels.length < 3) throw new Error(`Not an rgb() colour: ${rgb}`);
  const [r, g, b] = channels.slice(0, 3).map((value) => {
    const c = Number(value) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The WCAG 2 contrast ratio of two colour tokens (1 to 21). */
export function tokenContrast(foreground: string, background: string): number {
  const [lighter, darker] = [
    luminance(tokenColor(foreground)),
    luminance(tokenColor(background)),
  ].sort((a, b) => b - a) as [number, number];
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * The colour an element is seen on: its own background, or that of the nearest ancestor that has
 * one. For the test of a story that says a line or a mark can be seen – a colour that is not
 * transparent can still be the one of the ground.
 */
export function backgroundBehind(element: Element): string {
  for (let box: Element | null = element; box; box = box.parentElement) {
    const color = getComputedStyle(box).backgroundColor;
    if (color !== 'rgba(0, 0, 0, 0)') {
      return color;
    }
  }
  // Nothing has a background: the canvas of the page.
  return 'rgb(255, 255, 255)';
}
