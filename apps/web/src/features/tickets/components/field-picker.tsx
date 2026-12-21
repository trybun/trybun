'use client';

import { Button } from '@trybun/ui/components/button';
import { PendingSpinner } from '@trybun/ui/components/pending-spinner';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@trybun/ui/components/select';
import { TABLET_MEDIA_QUERY, useMediaQuery } from '@trybun/ui/hooks/use-media-query';
import { ChevronDownIcon } from 'lucide-react';
import { type ReactNode, type Ref, useState } from 'react';
import type { PickerGroup } from './field-sheet.js';
import { LazyFieldSheet } from './lazy-field-sheet.js';

/**
 * A field of the ticket view that saves on selection (§3.2, Q10): a `Select` from the tablet
 * breakpoint on, a button that opens a bottom sheet on phones (§18.6, Rule 9). Choosing the
 * current value changes nothing. `value` is `null` while the field is not set (`placeholder`).
 * `alert` – the error of a read of its choices with **Try again** – shows in the bottom sheet only;
 * from the tablet breakpoint on, the owner shows it beside the picker. `ref` reaches the control
 * that opens the choices and `sheetBodyRef` the body of the bottom sheet, e.g. for the focus once
 * the choices have been read again. `pending` shows a spinner after about 1 s while the choice is
 * saved and `describedBy` links the error of a refused one (`ControlError`), both on the control
 * that keeps the focus (§18 situation map, A1); it is never disabled for a pending change.
 * `unavailable` takes no choice while another action runs – the bulk bar while its change is sent –
 * but keeps the focus (`aria-disabled`; its choices do not open), as every control that a pending
 * action makes unavailable (§18.5); Base UI's `disabled` would take the trigger out of the order of
 * focus.
 */
export function FieldPicker({
  label,
  value,
  placeholder,
  groups,
  disabled = false,
  unavailable = false,
  pending = false,
  describedBy,
  alert,
  ref,
  sheetBodyRef,
  onValueChange,
}: {
  label: string;
  value: string | null;
  placeholder: string;
  groups: PickerGroup[];
  disabled?: boolean;
  unavailable?: boolean;
  pending?: boolean;
  describedBy?: string;
  alert?: ReactNode;
  ref?: Ref<HTMLButtonElement>;
  sheetBodyRef?: Ref<HTMLDivElement>;
  onValueChange: (value: string) => void;
}) {
  const isSheet = !useMediaQuery(TABLET_MEDIA_QUERY);
  const [isOpen, setIsOpen] = useState(false);
  const [isSelectOpen, setIsSelectOpen] = useState(false);
  const options = groups.flatMap((group) => group.options);
  const current = options.find((option) => option.value === value)?.label ?? placeholder;
  const choose = (next: string) => {
    // An unavailable picker takes no choice, also not the typeahead of its closed select, which
    // Base UI commits without opening the list.
    if (!unavailable && next !== value) {
      onValueChange(next);
    }
  };

  if (isSheet) {
    return (
      <>
        <Button
          ref={ref}
          type="button"
          variant="outline"
          aria-haspopup="dialog"
          aria-label={`${label}: ${current}`}
          aria-describedby={describedBy}
          disabled={disabled || unavailable}
          focusableWhenDisabled={unavailable}
          className="w-full justify-between"
          onClick={() => setIsOpen(true)}
        >
          <span className="truncate">{current}</span>
          <span className="flex items-center gap-1.5">
            {pending && <PendingSpinner slot="field-picker-pending" delayed />}
            <ChevronDownIcon aria-hidden className="text-muted-foreground" />
          </span>
        </Button>
        {isOpen && (
          <LazyFieldSheet
            title={label}
            value={value}
            groups={groups}
            alert={alert}
            bodyRef={sheetBodyRef}
            onValueChange={choose}
            onClose={() => setIsOpen(false)}
          />
        )}
      </>
    );
  }
  return (
    <Select
      items={options}
      value={value}
      disabled={disabled}
      open={isSelectOpen && !unavailable}
      onOpenChange={(open) => setIsSelectOpen(open && !unavailable)}
      onValueChange={(next) => {
        if (typeof next === 'string') {
          choose(next);
        }
      }}
    >
      <SelectTrigger
        ref={ref}
        aria-label={label}
        aria-describedby={describedBy}
        aria-disabled={unavailable || undefined}
        pending={pending}
        className="w-full"
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {groups.map((group) =>
          group.label === '' ? (
            group.options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))
          ) : (
            <SelectGroup key={group.label}>
              <SelectLabel>{group.label}</SelectLabel>
              {group.options.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectGroup>
          ),
        )}
      </SelectContent>
    </Select>
  );
}
