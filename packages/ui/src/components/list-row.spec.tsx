// @vitest-environment jsdom
import { act, createRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RowList } from './list-row.js';

// React's act() in a test environment without Testing Library.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

/** A section as `Section` renders it, with the list of `names` – or its empty text without any. */
function Members({ names, listRef }: { names: string[]; listRef?: React.Ref<HTMLUListElement> }) {
  return (
    <section aria-labelledby="members-title">
      <h2 id="members-title">Members</h2>
      {names.length === 0 ? (
        <p>No members.</p>
      ) : (
        <RowList ref={listRef}>
          {names.map((name) => (
            <li key={name}>
              <button type="button">Remove {name}</button>
            </li>
          ))}
        </RowList>
      )}
    </section>
  );
}

const button = (name: string) =>
  [...container.querySelectorAll('button')].find((b) => b.textContent === name)!;
/** Lets the `MutationObserver` and the microtasks run. */
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

describe('RowList (#775)', () => {
  it('gives the focus to the next row when the focused row is removed', async () => {
    act(() => root.render(<Members names={['Ada', 'Jan', 'Ola']} />));
    button('Remove Jan').focus();

    act(() => root.render(<Members names={['Ada', 'Ola']} />));
    await settle();

    expect(document.activeElement).toBe(button('Remove Ola'));
  });

  it('gives the focus to the heading when the last row leaves with the list', async () => {
    act(() => root.render(<Members names={['Ada']} />));
    button('Remove Ada').focus();

    act(() => root.render(<Members names={[]} />));
    await settle();

    expect(document.activeElement).toBe(container.querySelector('h2'));
  });

  it('still hands its element to the ref of the caller', () => {
    const listRef = createRef<HTMLUListElement>();
    act(() => root.render(<Members names={['Ada']} listRef={listRef} />));

    expect(listRef.current?.tagName).toBe('UL');

    act(() => root.render(<Members names={[]} listRef={listRef} />));
    expect(listRef.current).toBeNull();
  });

  it('runs the clean-up of a callback ref of the caller (React 19)', () => {
    const calls: string[] = [];
    const listRef = (list: HTMLUListElement | null) => {
      calls.push(list === null ? 'null' : 'set');
      return () => {
        calls.push('cleanup');
      };
    };
    act(() => root.render(<Members names={['Ada']} listRef={listRef} />));
    act(() => root.render(<Members names={[]} listRef={listRef} />));

    expect(calls).toEqual(['set', 'cleanup']);
  });

  it('keeps its place across a re-render with a new inline ref', async () => {
    act(() => root.render(<Members names={['Ada', 'Jan']} listRef={() => undefined} />));
    button('Remove Ada').focus();

    act(() => root.render(<Members names={['Jan']} listRef={() => undefined} />));
    await settle();

    expect(document.activeElement).toBe(button('Remove Jan'));
  });
});
