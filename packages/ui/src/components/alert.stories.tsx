import type { Meta, StoryObj } from '@storybook/react-vite';
import { AlertTriangleIcon, CircleCheckIcon, InfoIcon, OctagonAlertIcon } from 'lucide-react';
import { expect } from 'storybook/test';
import { viewport } from '../../.storybook/viewports.js';
import { Alert, AlertDescription, AlertTitle } from './alert.js';
import { Button } from './button.js';

const meta = {
  title: 'Components/Alert',
  component: Alert,
  argTypes: {
    variant: {
      control: 'select',
      options: ['default', 'info', 'warning', 'destructive', 'success'],
    },
  },
  render: (args) => (
    <Alert {...args}>
      <AlertTitle>Project archived</AlertTitle>
      <AlertDescription>Tickets of an archived project are read-only.</AlertDescription>
    </Alert>
  ),
} satisfies Meta<typeof Alert>;

export default meta;

type Story = StoryObj<typeof meta>;

// No live region: a banner is said by the focus that moves into it (§18 situation map, question 16).
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const alert = canvasElement.querySelector<HTMLElement>('[data-slot="alert"]')!;
    await expect(alert).not.toHaveAttribute('role');
    await expect(alert).toHaveTextContent('Project archived');
    await expect(alert).toHaveTextContent('read-only');
  },
};

export const Info: Story = { args: { variant: 'info' } };

export const Warning: Story = { args: { variant: 'warning' } };

export const Destructive: Story = {
  args: { variant: 'destructive', role: 'alert' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toBeVisible();
  },
};

export const WithIcon: Story = {
  args: { variant: 'warning' },
  render: (args) => (
    <Alert {...args}>
      <AlertTriangleIcon aria-hidden />
      <AlertTitle>Unsaved changes</AlertTitle>
      <AlertDescription>Leaving the page discards them.</AlertDescription>
    </Alert>
  ),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-slot="alert"] svg')).not.toBeNull();
  },
};

// An action on a status alert, e.g. Unarchive on a warning: the bordered neutral action of the
// system, as on the page (Primer, Polaris); a secondary fill would vanish on the tint (1.00:1).
export const WithAction: Story = {
  args: { variant: 'warning' },
  render: (args) => (
    <Alert {...args}>
      <AlertTriangleIcon aria-hidden />
      <AlertTitle>This organization is archived</AlertTitle>
      <AlertDescription className="flex flex-col gap-3">
        It is read-only until it is unarchived.
        <Button variant="outline" className="w-fit">
          Unarchive
        </Button>
      </AlertDescription>
    </Alert>
  ),
  play: async ({ canvas, canvasElement }) => {
    // Bordered, so its shape shows on the tint; the axe check of the story holds its label.
    const button = getComputedStyle(canvas.getByRole('button', { name: 'Unarchive' }));
    const alert = getComputedStyle(canvasElement.querySelector('[data-slot="alert"]')!);
    await expect(button.borderTopStyle).toBe('solid');
    await expect(button.borderTopWidth).not.toBe('0px');
    await expect(button.borderTopColor).not.toBe(alert.backgroundColor);
  },
};

const overview = () => (
  <div className="flex flex-col gap-3">
    <Alert>
      <AlertTitle>Default</AlertTitle>
      <AlertDescription>A neutral note.</AlertDescription>
    </Alert>
    <Alert variant="info">
      <InfoIcon aria-hidden />
      <AlertTitle>Info</AlertTitle>
      <AlertDescription>Something worth knowing.</AlertDescription>
    </Alert>
    <Alert variant="warning">
      <AlertTriangleIcon aria-hidden />
      <AlertTitle>Warning</AlertTitle>
      <AlertDescription>Check before you continue.</AlertDescription>
    </Alert>
    <Alert variant="destructive">
      <OctagonAlertIcon aria-hidden />
      <AlertTitle>Error</AlertTitle>
      <AlertDescription>The project could not be saved.</AlertDescription>
    </Alert>
    <Alert variant="success">
      <CircleCheckIcon aria-hidden />
      <AlertTitle>Project ERP deleted</AlertTitle>
    </Alert>
  </div>
);

export const Phone: Story = {
  render: overview,
  globals: viewport('phone'),
  play: async ({ canvasElement }) => {
    for (const alert of canvasElement.querySelectorAll<HTMLElement>('[data-slot="alert"]')) {
      await expect(alert.scrollWidth).toBeLessThanOrEqual(alert.clientWidth);
    }
  },
};

export const Tablet: Story = { render: overview, globals: viewport('tablet') };

export const Desktop: Story = { render: overview, globals: viewport('desktop') };
