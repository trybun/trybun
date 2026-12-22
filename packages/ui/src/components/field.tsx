'use client';

import { Field as FieldPrimitive } from '@base-ui/react/field';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@trybun/ui/lib/utils';
import { createContext, use, useEffect, useRef } from 'react';
import type * as React from 'react';

import { Label } from '@trybun/ui/components/label';
import { Separator } from '@trybun/ui/components/separator';
import { ErrorLineContent, errorLineClass } from '@trybun/ui/components/error-line';

// The parts of Base UI need its Field; outside one (e.g. the description or the error of a
// `FieldSet`, the label of a choice card) they render the plain elements of shadcn/ui.
const InFieldContext = createContext(false);

function FieldSet({ className, ...props }: React.ComponentProps<'fieldset'>) {
  return (
    <fieldset
      data-slot="field-set"
      className={cn(
        'flex flex-col gap-4 has-[>[data-slot=checkbox-group]]:gap-3 has-[>[data-slot=radio-group]]:gap-3',
        className,
      )}
      {...props}
    />
  );
}

function FieldLegend({
  className,
  variant = 'legend',
  ...props
}: React.ComponentProps<'legend'> & { variant?: 'legend' | 'label' }) {
  return (
    <legend
      data-slot="field-legend"
      data-variant={variant}
      className={cn(
        'mb-1.5 font-medium data-[variant=label]:text-sm data-[variant=legend]:text-base',
        className,
      )}
      {...props}
    />
  );
}

function FieldGroup({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="field-group"
      className={cn(
        'group/field-group @container/field-group flex w-full flex-col gap-5 data-[slot=checkbox-group]:gap-3 *:data-[slot=field-group]:gap-4',
        className,
      )}
      {...props}
    />
  );
}

// A row of a checkbox, a radio button or a switch with its label is at least as high as a touch
// target (`min-h-target`: 44 px, none with a precise pointer on desktop), so the 44 px hit area of
// a centred control fits inside its own row and the rows of a list do not share it (§2.9, #670).
// With `FieldContent` the control sits at the top and its area reaches about 10 px above the row,
// so a list of such rows needs `gap-4` to keep the areas 4 px apart. A row inside a choice card is
// left alone: the card is the target and has its own height.
const CONTROL_ROW =
  'not-in-data-[slot=field-label]:has-[>[data-slot=checkbox],>[data-slot=radio-group-item],>[data-slot=switch]]:min-h-target';

const fieldVariants = cva('group/field flex w-full gap-2', {
  variants: {
    orientation: {
      vertical: 'flex-col *:w-full [&>.sr-only]:w-auto',
      horizontal: [
        'flex-row items-center has-[>[data-slot=field-content]]:items-start *:data-[slot=field-label]:flex-auto has-[>[data-slot=field-content]]:[&>[role=checkbox],[role=radio]]:mt-px',
        CONTROL_ROW,
      ],
      responsive:
        'flex-col *:w-full @md/field-group:flex-row @md/field-group:items-center @md/field-group:*:w-auto @md/field-group:has-[>[data-slot=field-content]]:items-start @md/field-group:*:data-[slot=field-label]:flex-auto [&>.sr-only]:w-auto @md/field-group:has-[>[data-slot=field-content]]:[&>[role=checkbox],[role=radio]]:mt-px',
    },
  },
  defaultVariants: {
    orientation: 'vertical',
  },
});

// The Field of Base UI links its label, description and error with the control (`Input` and the
// other Base UI controls): `htmlFor`, `aria-describedby` and, with `invalid`, `aria-invalid` (§13.4).
// A form library sets `invalid` and renders `FieldError`; the field does no validation of its own.
function Field({
  className,
  orientation = 'vertical',
  ...props
}: FieldPrimitive.Root.Props & VariantProps<typeof fieldVariants>) {
  return (
    <InFieldContext value={true}>
      <FieldPrimitive.Root
        role="group"
        data-slot="field"
        data-orientation={orientation}
        className={cn(fieldVariants({ orientation }), className)}
        {...props}
      />
    </InFieldContext>
  );
}

function FieldContent({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="field-content"
      className={cn('group/field-content flex flex-1 flex-col gap-0.5 leading-snug', className)}
      {...props}
    />
  );
}

function FieldLabel({ className, ...props }: React.ComponentProps<typeof Label>) {
  const labelProps = {
    'data-slot': 'field-label',
    className: cn(
      'group/field-label peer/field-label flex w-fit gap-2 leading-snug group-data-invalid/field:text-destructive group-data-disabled/field:opacity-50 has-data-checked:border-primary has-data-checked:bg-selected has-[>[data-slot=field]]:rounded-container has-[>[data-slot=field]]:border has-[>[data-slot=field]]:not-has-[:disabled,[data-disabled],[aria-disabled=true]]:not-has-data-checked:hover:bg-accent has-[>[data-slot=field]]:has-[:focus-visible]:border-ring has-[>[data-slot=field]]:has-[:focus-visible]:ring-1 has-[>[data-slot=field]]:has-[:focus-visible]:ring-ring has-[>[data-slot=field]]:has-data-checked:has-[:focus-visible]:ring-2 has-[>[data-slot=field]]:has-data-checked:has-[:focus-visible]:ring-offset-2 has-[>[data-slot=field]]:has-data-checked:has-[:focus-visible]:ring-offset-background *:data-[slot=field]:p-2.5',
      'has-[>[data-slot=field]]:w-full has-[>[data-slot=field]]:flex-col',
      // A choice card is a touch target: 44 px high on touch, its row centred (§2.9, #670).
      'has-[>[data-slot=field]]:min-h-target has-[>[data-slot=field]]:justify-center',
      className,
    ),
    ...props,
  };
  return use(InFieldContext) ? (
    <FieldPrimitive.Label render={<Label />} {...labelProps} />
  ) : (
    <Label {...labelProps} />
  );
}

function FieldTitle({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="field-label"
      className={cn(
        'flex w-fit items-center gap-2 text-sm font-medium group-data-disabled/field:opacity-50',
        className,
      )}
      {...props}
    />
  );
}

function FieldDescription({ className, ...props }: React.ComponentProps<'p'>) {
  const descriptionProps = {
    'data-slot': 'field-description',
    className: cn(
      'text-left text-sm leading-normal font-normal text-muted-foreground group-has-data-horizontal/field:text-balance [[data-variant=legend]+&]:-mt-1.5',
      'last:mt-0 nth-last-2:-mt-1',
      '[&>a]:text-link [&>a]:underline [&>a]:underline-offset-4',
      className,
    ),
    ...props,
  };
  return use(InFieldContext) ? (
    <FieldPrimitive.Description {...descriptionProps} />
  ) : (
    <p {...descriptionProps} />
  );
}

function FieldSeparator({
  children,
  className,
  ...props
}: React.ComponentProps<'div'> & {
  children?: React.ReactNode;
}) {
  return (
    <div
      data-slot="field-separator"
      data-content={!!children}
      className={cn(
        'relative -my-2 h-5 text-sm group-data-[variant=outline]/field-group:-mb-2',
        className,
      )}
      {...props}
    >
      <Separator className="absolute inset-0 top-1/2" />
      {children && (
        <span
          className="relative mx-auto block w-fit bg-background px-2 text-muted-foreground"
          data-slot="field-separator-content"
        >
          {children}
        </span>
      )}
    </div>
  );
}

function errorContent(children: React.ReactNode, errors: FieldErrorProps['errors']) {
  if (children) {
    return children;
  }
  if (!errors?.length) {
    return null;
  }
  const uniqueErrors = [...new Map(errors.map((error) => [error?.message, error])).values()];
  if (uniqueErrors.length === 1) {
    return uniqueErrors[0]?.message;
  }
  return (
    // The error icon of the line stands before them, so the list has no markers of its own.
    <ul className="flex flex-col gap-1">
      {uniqueErrors.map((error, index) => error?.message && <li key={index}>{error.message}</li>)}
    </ul>
  );
}

type FieldErrorProps = React.ComponentProps<'div'> & {
  /** Errors of a form library, e.g. `[fieldState.error]` of React Hook Form. */
  errors?: Array<{ message?: string } | undefined>;
};

// Shown whenever it has content, so the form library decides when (`match` of Base UI), as the
// error line of `error-line.tsx`, shared with `ControlError`. It is no
// live region (#591): inside a `Field`, Base UI links it to the control (`aria-describedby`), and
// the form moves focus to the first invalid control, so a screen reader reads the error with the
// name of the field once, as in GOV.UK, Primer, Polaris and Base UI. Outside a `Field` (a
// `FieldSet`), the caller links it with `id` and `aria-describedby`. The error of the whole form
// is `FormError`.
function FieldError({ className, children, errors, ...props }: FieldErrorProps) {
  const isInField = use(InFieldContext);
  const content = errorContent(children, errors);
  if (!content) {
    return null;
  }

  const errorProps = {
    'data-slot': 'field-error',
    className: errorLineClass(className),
    ...props,
  };
  return isInField ? (
    <FieldPrimitive.Error match {...errorProps}>
      <ErrorLineContent>{content}</ErrorLineContent>
    </FieldPrimitive.Error>
  ) : (
    <div {...errorProps}>
      <ErrorLineContent>{content}</ErrorLineContent>
    </div>
  );
}

/**
 * The error of a whole form, e.g. a refusal of the server after a submit (#591). It takes focus when
 * it appears or its text changes, so a screen reader reads it and the keyboard continues from it,
 * as Primer ("always use focus management") and Deque advise; it is no live region, which would
 * read it twice with the focus. The form renders it only while it has an error (and clears it
 * before a new submit), so a refusal again shows it, and focuses it, anew.
 */
function FormError({
  className,
  children,
  ...props
}: Omit<React.ComponentProps<'div'>, 'children'> & { children: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, [children]);
  return (
    <div
      ref={ref}
      tabIndex={-1}
      data-slot="form-error"
      // The error line of a field and a control, with the icon (§18 situation map, question 25). A
      // keyboard user sees where focus went, as on the error summary of GOV.UK.
      className={errorLineClass(
        cn(
          'rounded-inner focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-hidden',
          className,
        ),
      )}
      {...props}
    >
      <ErrorLineContent>{children}</ErrorLineContent>
    </div>
  );
}

export {
  Field,
  FieldLabel,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldContent,
  FieldTitle,
  FormError,
};
