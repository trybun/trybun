import { describe, expect, it } from 'vitest';
import { cn } from './utils.js';

describe('cn', () => {
  it.each([
    [
      'a text size and a text colour',
      ['text-sm', 'text-muted-foreground'],
      'text-sm text-muted-foreground',
    ],
    [
      'a text size and a semantic colour',
      ['text-xs', 'text-destructive'],
      'text-xs text-destructive',
    ],
    ['two text sizes', ['text-sm', 'text-base'], 'text-base'],
    ['two text colours', ['text-foreground', 'text-brand-accent'], 'text-brand-accent'],
    ['two background tokens', ['bg-primary', 'bg-success'], 'bg-success'],
    ['a class name passed last', ['h-11 px-3', 'px-4'], 'h-11 px-4'],
    ['two role radii', ['rounded-control', 'rounded-container'], 'rounded-container'],
    ['a role radius and a fixed radius', ['rounded-control', 'rounded-full'], 'rounded-full'],
    ['role radii of one side', ['rounded-t-dialog', 'rounded-t-none'], 'rounded-t-none'],
    [
      'a role radius and a side',
      ['rounded-dialog', 'rounded-b-none'],
      'rounded-dialog rounded-b-none',
    ],
    ['two role shadows', ['shadow-overlay', 'shadow-modal'], 'shadow-modal'],
    ['a role shadow and none', ['shadow-overlay', 'shadow-none'], 'shadow-none'],
    ['a size token and a later auto height', ['h-control', 'h-auto'], 'h-auto'],
    ['a fixed height and a later size token', ['h-8', 'h-control'], 'h-control'],
    ['a size token and a later minimum', ['min-h-target', 'min-h-0'], 'min-h-0'],
    ['a fixed minimum and a later item token', ['min-h-11', 'min-h-menu-item'], 'min-h-menu-item'],
    [
      'a fixed minimum and a later navigation token',
      ['min-h-11', 'min-h-nav-item'],
      'min-h-nav-item',
    ],
    ['a fixed height and a later row token', ['h-10', 'h-row'], 'h-row'],
    ['two icon sizes', ['size-icon', 'size-icon-nav'], 'size-icon-nav'],
    ['an icon size and a later fixed size', ['size-icon', 'size-8'], 'size-8'],
    [
      'an icon size of the svg of a component and of the caller',
      [
        "[&_svg:not([class*='size-'])]:size-icon",
        "[&_svg:not([class*='size-'])]:size-icon-compact",
      ],
      "[&_svg:not([class*='size-'])]:size-icon-compact",
    ],
    ['two duration tokens', ['duration-fast', 'duration-slow'], 'duration-slow'],
    ['a duration token and a later none', ['duration-drawer', 'duration-0'], 'duration-0'],
    ['two easing tokens', ['ease-sheet', 'ease-emphasized'], 'ease-emphasized'],
    ['an easing token and a later keyword', ['ease-default', 'ease-out'], 'ease-out'],
    [
      'a transition and a later duration token',
      ['transition-colors duration-default', 'duration-base'],
      'transition-colors duration-base',
    ],
    ['two text styles', ['type-body', 'type-caption'], 'type-caption'],
    ['prose and a later text style', ['type-body-prose', 'type-body-strong'], 'type-body-strong'],
    [
      'a size and a later prose style',
      ['text-sm leading-none', 'type-body-prose'],
      'type-body-prose',
    ],
    [
      'a text size and a text style',
      ['text-sm leading-none font-medium', 'type-title-group'],
      'type-title-group',
    ],
    [
      'a text style and a colour',
      ['type-body', 'text-muted-foreground'],
      'type-body text-muted-foreground',
    ],
    ['a text style and a later weight', ['type-body', 'font-semibold'], 'type-body font-semibold'],
    [
      'a text style and a later variant',
      ['type-body', 'md:type-body-reading'],
      'type-body md:type-body-reading',
    ],
    [
      'a text size and a text style at one breakpoint',
      ['md:text-sm', 'md:type-body'],
      'md:type-body',
    ],
  ])('merges %s', (_case, classes, expected) => {
    expect(cn(...classes)).toBe(expected);
  });
});
