'use client';

import { type TicketVisibility, ticketVisibilitySchema } from '@trybun/contracts/tickets';
import { Alert, AlertDescription } from '@trybun/ui/components/alert';
import { Field, FieldLabel, FieldLegend, FieldSet, FieldTitle } from '@trybun/ui/components/field';
import { PendingSpinner } from '@trybun/ui/components/pending-spinner';
import { RadioGroup, RadioGroupItem } from '@trybun/ui/components/radio-group';
import { TriangleAlertIcon } from 'lucide-react';
import { announce } from '@trybun/ui/lib/announce';
import { useTranslations } from 'next-intl';
import { type Ref, useRef } from 'react';

/**
 * The visibility of an end user's ticket (§5.1, S1-11 Q14): a radio group of the options the API
 * allows – every option visible, one tap chooses it – and the warning of §5.1 while **All
 * customers** is chosen. The warning appears after the person's own choice, away from the focus,
 * so its text is said when it is chosen (`announce()`; the banner is no live region, §18
 * situation map, question 16). `data-tour` marks it for the tour of S1-18.
 */
export function VisibilityChoice({
  options,
  value,
  onValueChange,
  disabled = false,
  name,
  inputRef,
  isWarningSaid = true,
  pending = false,
  describedBy,
}: {
  options: readonly TicketVisibility[];
  value: TicketVisibility;
  onValueChange: (value: TicketVisibility) => void;
  disabled?: boolean;
  name?: string;
  inputRef?: Ref<HTMLInputElement>;
  /**
   * Whether the choice of All customers says the warning; a choice that is saved at once says it
   * with its outcome instead, in one message (`PortalVisibility`).
   */
  isWarningSaid?: boolean;
  /**
   * A choice that saves on selection is being saved: a spinner beside the chosen option after
   * about 1 s; `describedBy` links the error of a refused one (§18 situation map, A1).
   */
  pending?: boolean;
  describedBy?: string;
}) {
  const t = useTranslations('tickets');
  // Another choice withdraws a warning not said yet, e.g. when the arrow keys pass All customers.
  const withdrawWarning = useRef<() => void>(undefined);
  return (
    <FieldSet data-tour="ticket-form-visibility">
      <FieldLegend variant="label">{t('visibility.label')}</FieldLegend>
      <RadioGroup
        inputRef={inputRef}
        name={name}
        value={value}
        disabled={disabled}
        aria-describedby={describedBy}
        onValueChange={(next) => {
          const visibility = ticketVisibilitySchema.parse(next);
          withdrawWarning.current?.();
          withdrawWarning.current =
            visibility === 'all_customers' && isWarningSaid
              ? announce(t('visibility.warning'))
              : undefined;
          onValueChange(visibility);
        }}
      >
        {options.map((option) => (
          <FieldLabel key={option}>
            <Field orientation="horizontal">
              <RadioGroupItem value={option} />
              <FieldTitle>{t(`visibilities.${option}`)}</FieldTitle>
              {pending && option === value && <PendingSpinner slot="visibility-pending" delayed />}
            </Field>
          </FieldLabel>
        ))}
      </RadioGroup>
      {value === 'all_customers' && (
        <Alert variant="warning">
          <TriangleAlertIcon aria-hidden />
          <AlertDescription>{t('visibility.warning')}</AlertDescription>
        </Alert>
      )}
    </FieldSet>
  );
}
