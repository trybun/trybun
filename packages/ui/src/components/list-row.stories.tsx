import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { viewport } from '../../.storybook/viewports.js';
import { Button } from './button.js';
import { ListRow, RowActions, RowContent, RowDescription, RowList, RowTitle } from './list-row.js';

const meta = {
  title: 'Components/ListRow',
  component: ListRow,
  args: { children: null },
} satisfies Meta<typeof ListRow>;

export default meta;

type Story = StoryObj<typeof meta>;

const boxOf = (element: Element) => element.getBoundingClientRect();

// Rows that link to their records: the whole card is the link, with a chevron at its end.
export const Links: Story = {
  // Its test reads colours as they are written, which forced colours replace.
  tags: ['authored-colours'],
  globals: viewport('desktop'),
  render: () => (
    <RowList aria-label="Projects" className="max-w-xl">
      <ListRow render={<a href="#erp" data-router-link="" />} className="border-l-4">
        <RowContent>
          <RowTitle>ERP rollout</RowTitle>
          <RowDescription>Project manager</RowDescription>
        </RowContent>
      </ListRow>
      <ListRow render={<a href="#portal" />}>
        <RowContent>
          <RowTitle>
            Customer portal of the organization with a very long name that does not fit one line
          </RowTitle>
        </RowContent>
      </ListRow>
    </RowList>
  ),
  play: async ({ canvas, userEvent }) => {
    // A list of two items, announced with its length.
    const list = canvas.getByRole('list', { name: 'Projects' });
    // The role is written out: Safari with VoiceOver drops it from a `ul` without bullets.
    await expect(list).toHaveAttribute('role', 'list');
    await expect(getComputedStyle(list).rowGap).toBe('8px');
    await expect(canvas.getAllByRole('listitem')).toHaveLength(2);
    const link = canvas.getByRole('link', { name: /ERP rollout/ });
    await expect(link.parentElement?.tagName).toBe('LI');
    await expect(link).toHaveAttribute('href', '#erp');
    await expect(link).toHaveAttribute('data-router-link');
    // The card is the link: as wide as the list, with the border and the class of the place.
    await expect(Math.round(boxOf(link).width)).toBe(Math.round(boxOf(list).width));
    await expect(getComputedStyle(link).borderLeftWidth).toBe('4px');
    await expect(getComputedStyle(link).minHeight).toBe('44px');
    await expect(getComputedStyle(link).alignItems).toBe('center');
    await expect(getComputedStyle(link).borderTopWidth).toBe('1px');
    await expect(getComputedStyle(link).borderRadius).not.toBe('0px');
    const chevron = link.querySelector('svg')!;
    await expect(chevron).toHaveAttribute('aria-hidden', 'true');
    await expect(boxOf(chevron).right).toBeLessThanOrEqual(boxOf(link).right);
    await expect(boxOf(chevron).left).toBeGreaterThan(boxOf(canvas.getByText('ERP rollout')).left);
    await expect(Math.round(boxOf(chevron).width)).toBe(16);
    // Title in medium UI text, description muted.
    const title = canvas.getByText('ERP rollout');
    await expect(getComputedStyle(title).fontSize).toBe('14px');
    await expect(getComputedStyle(title).fontWeight).toBe('500');
    const description = canvas.getByText('Project manager');
    await expect(getComputedStyle(description).color).not.toBe(getComputedStyle(title).color);
    // A long title is cut to one line and leaves room for the chevron.
    const long = canvas.getByText(/Customer portal of the organization/);
    await expect(Math.round(boxOf(long).height)).toBe(20);
    await expect(long.scrollWidth).toBeGreaterThan(long.clientWidth);
    // The chevron keeps its width beside it.
    const squeezed = long.closest('a')!.querySelector('svg')!;
    await expect(Math.round(boxOf(squeezed).width)).toBe(16);
    await expect(boxOf(squeezed).right).toBeLessThanOrEqual(boxOf(long.closest('a')!).right);
    // One stop of the Tab key per row, with a visible focus.
    await userEvent.tab();
    await expect(link).toHaveFocus();
    await expect(getComputedStyle(link).boxShadow).not.toBe('none');
  },
};

// Rows with actions: content and controls side by side from the tablet width on.
export const WithActions: Story = {
  globals: viewport('desktop'),
  render: () => (
    <RowList className="max-w-xl">
      <ListRow>
        <RowContent>
          <RowTitle wrap>
            A title that is shown in full even when it needs more than one line of the card
          </RowTitle>
          <RowDescription>ada@example.com</RowDescription>
        </RowContent>
        <RowActions>
          <Button variant="outline">Remove</Button>
        </RowActions>
      </ListRow>
    </RowList>
  ),
  play: async ({ canvas }) => {
    const item = canvas.getByRole('listitem');
    await expect(item.querySelector('a')).toBeNull();
    await expect(item.querySelector('svg')).toBeNull();
    const button = canvas.getByRole('button', { name: 'Remove' });
    const title = canvas.getByText(/A title that is shown in full/);
    await expect(boxOf(button).left).toBeGreaterThanOrEqual(boxOf(title).right);
    await expect(boxOf(title).height).toBeGreaterThan(20);
    await expect(getComputedStyle(title).overflowWrap).toBe('break-word');
    // The content takes the free width; the actions keep theirs, at the end of the card.
    await expect(getComputedStyle(title.parentElement!).flexGrow).toBe('1');
    await expect(Math.round(boxOf(button).right)).toBe(
      Math.round(boxOf(item).right - parseFloat(getComputedStyle(item).paddingRight) - 1),
    );
    await expect(getComputedStyle(item).paddingTop).toBe('12px');
    const centre = (box: DOMRect) => box.top + box.height / 2;
    await expect(Math.abs(centre(boxOf(button)) - centre(boxOf(item)))).toBeLessThan(1);
  },
};

// On a phone the actions stand below the content.
export const Phone: Story = {
  ...WithActions,
  globals: viewport('phone'),
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: 'Remove' });
    await expect(boxOf(button).top).toBeGreaterThanOrEqual(
      boxOf(canvas.getByText('ada@example.com')).bottom,
    );
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    );
  },
};

// A compact row stays on one line on every width.
export const Compact: Story = {
  globals: viewport('phone'),
  render: () => (
    <RowList>
      <ListRow compact>
        <RowContent>
          <RowTitle>acme.com</RowTitle>
        </RowContent>
        <RowActions>
          <Button variant="outline" size="sm">
            Remove
          </Button>
        </RowActions>
      </ListRow>
    </RowList>
  ),
  play: async ({ canvas }) => {
    const item = canvas.getByRole('listitem');
    const button = canvas.getByRole('button', { name: 'Remove' });
    const title = canvas.getByText('acme.com');
    await expect(boxOf(button).left).toBeGreaterThan(boxOf(title).left);
    await expect(boxOf(button).top).toBeLessThan(boxOf(title).bottom);
    await expect(getComputedStyle(item).minHeight).toBe('44px');
    await expect(getComputedStyle(item).paddingTop).toBe('6px');
    await expect(getComputedStyle(item).paddingLeft).toBe('12px');
  },
};

// A row of reading text: a 16 px title in a roomier, higher card with a larger chevron.
export const Reading: Story = {
  render: () => (
    <RowList className="max-w-xl">
      <ListRow size="reading" render={<a href="#ticket" />}>
        <RowContent>
          <RowTitle>My printer does not print</RowTitle>
          <RowDescription>Waiting for you</RowDescription>
        </RowContent>
      </ListRow>
      <ListRow size="reading">
        <RowContent>
          <RowTitle>A row without a link</RowTitle>
        </RowContent>
      </ListRow>
    </RowList>
  ),
  play: async ({ canvas }) => {
    const link = canvas.getByRole('link');
    const title = canvas.getByText('My printer does not print');
    await expect(getComputedStyle(title).fontSize).toBe('16px');
    await expect(getComputedStyle(title).lineHeight).toBe('24px');
    await expect(getComputedStyle(title).fontWeight).toBe('500');
    await expect(getComputedStyle(link).paddingLeft).toBe('16px');
    await expect(getComputedStyle(link).minHeight).toBe('80px');
    await expect(Math.round(boxOf(link.querySelector('svg')!).width)).toBe(20);
    // The description stays UI text.
    await expect(getComputedStyle(canvas.getByText('Waiting for you')).fontSize).toBe('14px');
    // A row without a link takes the size too.
    const plain = canvas.getByText('A row without a link');
    await expect(getComputedStyle(plain).fontSize).toBe('16px');
    await expect(getComputedStyle(plain.closest('li')!).paddingLeft).toBe('16px');
  },
};

// The classes of the place win over those of the size, in a row with and without a link, and a
// compact row of reading text keeps its low padding.
export const ClassesOfThePlace: Story = {
  render: () => (
    <RowList className="max-w-xl">
      <ListRow size="reading" render={<a href="#a" />} className="min-h-0 p-6">
        <RowContent>
          <RowTitle>Linked</RowTitle>
        </RowContent>
      </ListRow>
      <ListRow size="reading" className="p-6">
        <RowContent>
          <RowTitle>Plain</RowTitle>
        </RowContent>
      </ListRow>
      <ListRow size="reading" compact>
        <RowContent>
          <RowTitle>Compact</RowTitle>
        </RowContent>
      </ListRow>
    </RowList>
  ),
  play: async ({ canvas }) => {
    const linked = canvas.getByRole('link');
    await expect(getComputedStyle(linked).paddingLeft).toBe('24px');
    await expect(getComputedStyle(linked).minHeight).toBe('0px');
    const plain = canvas.getByText('Plain').closest('li')!;
    await expect(getComputedStyle(plain).paddingLeft).toBe('24px');
    const compact = canvas.getByText('Compact').closest('li')!;
    await expect(getComputedStyle(compact).paddingTop).toBe('6px');
    await expect(getComputedStyle(compact).paddingLeft).toBe('16px');
  },
};

// Rows that are links on a phone and a tablet: the card is as wide as the list and at least 44 px
// high, and nothing scrolls sideways.
export const LinksPhone: Story = {
  ...Links,
  globals: viewport('phone'),
  play: async ({ canvas }) => {
    const list = canvas.getByRole('list');
    for (const link of canvas.getAllByRole('link')) {
      await expect(Math.round(boxOf(link).width)).toBe(Math.round(boxOf(list).width));
      await expect(boxOf(link).height).toBeGreaterThanOrEqual(44);
    }
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    );
  },
};

export const LinksTablet: Story = { ...LinksPhone, globals: viewport('tablet') };

// Rows of reading text on a phone, where the portal shows them.
export const ReadingPhone: Story = {
  ...Reading,
  globals: viewport('phone'),
  play: async ({ canvas }) => {
    const link = canvas.getByRole('link');
    await expect(boxOf(link).height).toBeGreaterThanOrEqual(80);
    await expect(getComputedStyle(canvas.getByText('My printer does not print')).fontSize).toBe(
      '16px',
    );
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    );
  },
};

export const Tablet: Story = { ...WithActions, globals: viewport('tablet') };

export const Desktop: Story = {
  ...Links,
  // Static for the story tests, which do not read the tags through the spread.
  tags: ['authored-colours'],
};
