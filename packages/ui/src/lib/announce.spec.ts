// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ANNOUNCER_SLOT, announce } from './announce.js';
import { announceFromElement } from './announce-from-element.js';

let region: HTMLElement;
let field: HTMLInputElement;

beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = `<div data-slot="${ANNOUNCER_SLOT}"></div><input />`;
  region = document.querySelector<HTMLElement>(`[data-slot="${ANNOUNCER_SLOT}"]`)!;
  field = document.querySelector('input')!;
});

afterEach(() => {
  vi.runAllTimers();
  vi.useRealTimers();
});

describe('announce (#809)', () => {
  it('writes a message once nothing has happened for 150 ms', () => {
    announce('Comment added');
    vi.advanceTimersByTime(149);
    expect(region.textContent).toBe('');
    vi.advanceTimersByTime(1);
    expect(region.textContent).toBe('Comment added');
  });

  it('writes messages close together as one, in their order', () => {
    announce('setup.log: Available');
    vi.advanceTimersByTime(100);
    announce('Is it checked?');
    announce('Comment added');
    vi.advanceTimersByTime(149);
    expect(region.textContent).toBe('');
    vi.advanceTimersByTime(1);
    expect(region.textContent).toBe('setup.log: Available. Is it checked? Comment added');
  });

  it('waits until the focus has stayed for 150 ms', () => {
    announce('Comment added');
    vi.advanceTimersByTime(100);
    field.focus();
    vi.advanceTimersByTime(149);
    expect(region.textContent).toBe('');
    vi.advanceTimersByTime(1);
    expect(region.textContent).toBe('Comment added');
  });

  it('does not write again when the focus moves later', () => {
    announce('Comment added');
    vi.advanceTimersByTime(150);
    region.textContent = '';
    field.focus();
    vi.advanceTimersByTime(1_000);
    expect(region.textContent).toBe('');
  });

  it('leaves out a message withdrawn while it waits, and keeps one that was said', () => {
    const withdraw = announce('Sending…');
    withdraw();
    announce('Comment added');
    vi.advanceTimersByTime(150);
    expect(region.textContent).toBe('Comment added');

    const withdrawLater = announce('Saving…');
    vi.advanceTimersByTime(150);
    withdrawLater();
    vi.advanceTimersByTime(150);
    expect(region.textContent).toBe('Saving…');
  });

  it('says a text announced twice before it is said once', () => {
    announce('No tickets match');
    announce('No tickets match');
    vi.advanceTimersByTime(150);
    expect(region.textContent).toBe('No tickets match');
  });

  it('reads the text of an element when it is said', () => {
    const count = document.createElement('p');
    count.textContent = '3 selected';
    document.body.append(count);
    announceFromElement(count);
    count.textContent = '2 selected';
    announceFromElement(count);
    vi.advanceTimersByTime(150);
    expect(region.textContent).toBe('2 selected');

    announceFromElement(count);
    count.remove();
    vi.advanceTimersByTime(150);
    expect(region.textContent).toBe('2 selected');
  });

  it('ends with the latest of texts that return', () => {
    announce('3 selected');
    announce('2 selected');
    announce('3 selected');
    vi.advanceTimersByTime(150);
    expect(region.textContent).toBe('2 selected. 3 selected');
  });

  it('waits for a popup that closes, and for the focus it gives back', () => {
    const popup = document.createElement('div');
    popup.setAttribute('data-ending-style', '');
    document.body.append(popup);
    announce('Member added');
    vi.advanceTimersByTime(400);
    expect(region.textContent).toBe('');
    popup.remove();
    field.focus();
    vi.advanceTimersByTime(149);
    expect(region.textContent).toBe('');
    vi.advanceTimersByTime(1);
    expect(region.textContent).toBe('Member added');
  });

  it('says a repeated message again with a no-break space', () => {
    announce('3 selected');
    vi.advanceTimersByTime(150);
    announce('3 selected');
    vi.advanceTimersByTime(150);
    expect(region.textContent).toBe('3 selected\u00A0');
  });

  it('says nothing without the region, or once it has left', () => {
    announce('Comment added');
    region.remove();
    announce('Ticket created');
    vi.advanceTimersByTime(150);
    expect(region.textContent).toBe('');
  });
});
