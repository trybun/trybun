import type { Meta, StoryObj } from '@storybook/react-vite';
import { cloneElement } from 'react';
import { expect } from 'storybook/test';
import { computed, IS_FORCED_COLOURS } from '../../.storybook/forced-colours.js';
import { Heading } from './heading.js';
import { Skeleton, SkeletonGroup, SkeletonText } from './skeleton.js';
import { Text } from './text.js';

const meta = {
  title: 'Components/Skeleton',
  component: SkeletonGroup,
  args: { label: 'Loading the page…' },
  decorators: [
    (story) => (
      // The content area of a page, which a skeleton fills.
      <div className="w-full max-w-3xl">{story()}</div>
    ),
  ],
} satisfies Meta<typeof SkeletonGroup>;

export default meta;

type Story = StoryObj<typeof meta>;

/** The timing of the one CSS animation of an element, or `undefined` when it has none. */
function animationOf(element: Element) {
  const animations = element.getAnimations();
  if (animations.length === 0) {
    return undefined;
  }
  const [animation] = animations;
  return {
    name: (animation as CSSAnimation).animationName,
    timing: animation!.effect!.getTiming(),
  };
}

// A list page loading: a title line and rows, revealed after 1 s, pulsing twice without reduced
// motion, outlined in forced colours.
export const ListPage: Story = {
  // Also run with reduced motion (vitest.config.ts), where the shapes do not pulse.
  tags: ['reduced-motion'],
  args: {
    className: 'flex flex-col gap-6',
    children: (
      <>
        <SkeletonText variant="title-page" className="w-1/3" />
        <div className="flex flex-col gap-2">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-11 rounded-container" />
          ))}
        </div>
      </>
    ),
  },
  play: async ({ canvas, canvasElement }) => {
    const group = canvasElement.querySelector('[data-slot="skeleton-group"]')!;
    const shapes = [...canvasElement.querySelectorAll('[data-slot="skeleton"]')];
    await expect(shapes).toHaveLength(5);

    // One static text for a screen reader, visually hidden; no live region, nothing busy.
    const label = canvas.getByText('Loading the page…');
    await expect(label.getBoundingClientRect().width).toBeLessThanOrEqual(1);
    await expect(canvasElement.querySelector('[role="status"], [aria-live]')).toBeNull();
    await expect(canvasElement.querySelector('[aria-busy]')).toBeNull();
    // The shapes are decorative.
    for (const shape of shapes) {
      await expect(shape).toHaveAttribute('aria-hidden', 'true');
    }

    // Nothing for the first second; `both` holds the group transparent during the delay.
    const reveal = animationOf(group);
    await expect(reveal?.name).toBe('skeleton-reveal');
    await expect(reveal?.timing.delay).toBe(1000);
    await expect(reveal?.timing.fill).toBe('both');

    // Two pulses, starting with the reveal – none with reduced motion.
    const isMotionReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const shape of shapes) {
      const pulse = animationOf(shape);
      if (isMotionReduced) {
        await expect(pulse).toBeUndefined();
      } else {
        await expect(pulse?.name).toBe('skeleton-pulse');
        await expect(pulse?.timing.delay).toBe(1000);
        await expect(pulse?.timing.duration).toBe(2000);
        await expect(pulse?.timing.iterations).toBe(2);
      }
    }

    // Forced colours remove the background: an outline in the colour of the text draws each shape.
    if (IS_FORCED_COLOURS) {
      for (const shape of shapes) {
        const style = getComputedStyle(shape);
        await expect(style.outlineStyle).toBe('solid');
        await expect(style.outlineWidth).toBe('1px');
        await expect(style.outlineColor).toBe(computed('CanvasText'));
      }
    }
  },
};

/** Each text style of a line, with the real text it stands in for. */
const TEXT_ROLES = [
  ['title-page', (id: string) => <Heading level={1} variant="page" data-real={id} />],
  ['title-section', (id: string) => <Heading level={2} variant="section" data-real={id} />],
  ['title-group', (id: string) => <Heading level={3} variant="group" data-real={id} />],
  ['body-reading', (id: string) => <Text variant="body-reading" data-real={id} />],
  ['body', (id: string) => <Text variant="body" data-real={id} />],
  ['caption', (id: string) => <Text variant="caption" data-real={id} />],
] as const;

// A line of text takes the height of the real line of its text style, so nothing moves when the
// text arrives; the last of several lines ends early.
export const TextLines: Story = {
  args: {
    className: 'flex flex-col gap-4',
    children: (
      <>
        {TEXT_ROLES.map(([variant, real]) => (
          <div key={variant} className="flex items-start gap-4">
            <SkeletonText variant={variant} className="w-40" data-variant={variant} />
            {cloneElement(real(variant), {}, 'Text')}
          </div>
        ))}
        <div className="flex items-start gap-4">
          <SkeletonText lines={3} className="w-60" data-variant="paragraph" />
          <Text data-real="paragraph" className="w-60">
            One line
            <br />
            two lines
            <br />
            three lines
          </Text>
        </div>
      </>
    ),
  },
  play: async ({ canvasElement }) => {
    const height = (selector: string) =>
      canvasElement.querySelector(selector)!.getBoundingClientRect().height;
    for (const [variant] of TEXT_ROLES) {
      await expect(height(`[data-variant="${variant}"]`)).toBe(height(`[data-real="${variant}"]`));
    }
    await expect(height('[data-variant="paragraph"]')).toBe(height('[data-real="paragraph"]'));
    const lines = [
      ...canvasElement.querySelectorAll('[data-variant="paragraph"] [data-slot="skeleton"]'),
    ];
    await expect(lines).toHaveLength(3);
    await expect(lines[2]!.getBoundingClientRect().width).toBeLessThan(
      lines[0]!.getBoundingClientRect().width,
    );
  },
};
