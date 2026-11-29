import type { ReactElement } from 'react';

/**
 * Whether a React element tree – as a Server Component returns it, before rendering – contains an
 * element of the given type, in its children or in element props (`actions` of `PageHeader`).
 */
export function containsElement(node: unknown, type: unknown): boolean {
  if (Array.isArray(node)) {
    return node.some((child) => containsElement(child, type));
  }
  if (node === null || typeof node !== 'object' || !('props' in node)) {
    return false;
  }
  const element = node as ReactElement<Record<string, unknown>>;
  return (
    element.type === type ||
    Object.values(element.props).some((prop) => containsElement(prop, type))
  );
}
