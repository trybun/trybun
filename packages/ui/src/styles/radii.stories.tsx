import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';

/** The radius roles of `globals.css` and the pixel value each one must have. */
const ROLES = [
  { role: 'inner', className: 'rounded-inner', pixels: 4, use: 'checkboxes, items in menus' },
  { role: 'control', className: 'rounded-control', pixels: 6, use: 'buttons, fields' },
  { role: 'container', className: 'rounded-container', pixels: 8, use: 'cards, menus, toasts' },
  { role: 'dialog', className: 'rounded-dialog', pixels: 12, use: 'dialogs, bottom sheets' },
] as const;

function RadiusRoles() {
  return (
    <ul className="flex flex-wrap gap-4 text-sm">
      {ROLES.map((radius) => (
        <li key={radius.role} className="flex w-40 flex-col gap-2">
          <div
            data-testid={radius.role}
            className={`h-16 border border-input bg-muted ${radius.className}`}
          />
          <span className="font-medium">
            {radius.className} ({radius.pixels} px)
          </span>
          <span className="text-muted-foreground">{radius.use}</span>
        </li>
      ))}
    </ul>
  );
}

const meta = {
  title: 'Foundations/Radii',
  component: RadiusRoles,
} satisfies Meta<typeof RadiusRoles>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Each role resolves to its value, and the roles grow from inner to dialog. */
export const Roles: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    for (const radius of ROLES) {
      await expect(
        getComputedStyle(canvas.getByTestId(radius.role)).borderRadius,
        radius.className,
      ).toBe(`${radius.pixels}px`);
    }
    const values = ROLES.map((radius) => radius.pixels);
    await expect(values).toEqual([...values].sort((a, b) => a - b));
  },
};
