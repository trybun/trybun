'use client';

import { createContext, use } from 'react';
import type * as React from 'react';

const FormBusyContext = createContext(false);

/**
 * Whether the form around a control is being sent: the control then takes no change and keeps the
 * focus. Every control of `@trybun/ui` that holds a value of a form reads it; a control of a
 * feature that is made of buttons reads it itself.
 */
function useFormBusy(): boolean {
  return use(FormBusyContext);
}

/**
 * A form whose values take no change while they are sent (`isBusy`, §18.5), so nothing typed, chosen
 * or attached meanwhile is lost when the form leaves or starts again with its success. Its texts are
 * read-only, its other controls `aria-disabled` – never `disabled`, which would drop the focus –,
 * and a refusal gives them back with everything they held. The button that sends it is `pending` and
 * says so. The browser's own validation is off: the messages are the form's (§18.5).
 */
function Form({ isBusy, ...props }: React.ComponentProps<'form'> & { isBusy: boolean }) {
  return (
    <FormBusyContext value={isBusy}>
      <form data-slot="form" noValidate {...props} />
    </FormBusyContext>
  );
}

export { Form, useFormBusy };
