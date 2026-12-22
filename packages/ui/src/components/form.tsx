'use client';

import { createContext, use } from 'react';
import type * as React from 'react';

const FormBusyContext = createContext(false);

/**
 * Whether the form around a control is being sent: the control then takes no change and keeps the
 * focus. The controls of `@trybun/ui` that the forms use read it (§18.5 names them); a control
 * of a feature that is made of buttons, and a control new to such a form, reads it itself.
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
