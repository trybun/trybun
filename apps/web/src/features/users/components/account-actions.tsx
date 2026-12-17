'use client';

import type { User } from '@trybun/contracts/users';
import { Button } from '@trybun/ui/components/button';
import { ControlError, useControlError } from '@trybun/ui/components/control-error';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@trybun/ui/components/dropdown-menu';
import { announceChange, toast, undoToast } from '@trybun/ui/components/toast';
import { EllipsisVerticalIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import { LazyConfirmDialog } from '../../app-shell/components/lazy-confirm-dialog.js';
import { type AccountChange, useChangeAccount } from '../mutations.js';

/** The label of each change in the menu and the message after it. */
const CHANGES = {
  deactivate: { label: 'deactivate', done: 'deactivated' },
  reactivate: { label: 'reactivate', done: 'reactivated' },
  grant_admin: { label: 'grantAdmin', done: 'adminGranted' },
  revoke_admin: { label: 'revokeAdmin', done: 'adminRevoked' },
} as const satisfies Record<AccountChange, { label: string; done: string }>;

/**
 * The actions of an account on the Accounts page (§7.4): only those its `allowedActions` list.
 * Deactivating ends every session at once, which reactivating cannot restore, so it is confirmed
 * with its effects (B2 of the situation map, ADR 0028). Revoking the Administrator role is
 * restored in full by granting it, so it takes effect at once with Undo (B1); reactivating and
 * granting the role take effect directly and are said in place (A2). A failure of a change made
 * at the trigger shows under it (ADR 0030).
 */
export function AccountActions({
  user,
  name,
  errorClassName,
}: {
  user: User;
  name: string;
  /** Lays the error out under the trigger in its place: a card or a table cell. */
  errorClassName?: string;
}) {
  const t = useTranslations('users.accounts');
  const errorMessage = useErrorMessage();
  const changeAccount = useChangeAccount();
  const [isConfirmingDeactivation, setIsConfirmingDeactivation] = useState(false);
  const error = useControlError();

  if (user.allowedActions.length === 0) {
    return null;
  }
  // The confirmed deactivation keeps its failure toast until its dialog holds it (S1-22 PR 2).
  const deactivate = () =>
    changeAccount.mutate(
      { change: 'deactivate', userId: user.id },
      {
        onSuccess: () => {
          setIsConfirmingDeactivation(false);
          announceChange(t(CHANGES.deactivate.done, { name }));
        },
        onError: (failure) => {
          setIsConfirmingDeactivation(false);
          toast.add({ title: errorMessage(failure), type: 'error' });
        },
      },
    );
  // An Undo of a revoked role, which has no place on the page when it fails (A8).
  const restoreAdmin = () =>
    changeAccount.mutate(
      { change: 'grant_admin', userId: user.id },
      {
        onSuccess: () => announceChange(t('adminRestored', { name })),
        onError: (failure) => toast.add({ title: errorMessage(failure), type: 'error' }),
      },
    );
  /** A change at the trigger, whose failure shows under it. */
  const apply = (change: Exclude<AccountChange, 'deactivate'>) => {
    error.clear();
    changeAccount.mutate(
      { change, userId: user.id },
      {
        onSuccess: () => {
          if (change === 'revoke_admin') {
            // The title of the Undo toast says the change; the toast region reads it.
            undoToast({ title: t(CHANGES[change].done, { name }), onUndo: restoreAdmin });
          } else {
            announceChange(t(CHANGES[change].done, { name }));
          }
        },
        onError: (failure) => error.show(errorMessage(failure)),
      },
    );
  };
  const sent = changeAccount.isPending ? changeAccount.variables.change : undefined;
  const atTrigger = sent === 'deactivate' ? undefined : sent;
  const request = (change: AccountChange) => {
    if (change === 'deactivate') {
      setIsConfirmingDeactivation(true);
      return;
    }
    apply(change);
  };
  const pendingMessages = {
    reactivate: t('reactivating'),
    grant_admin: t('grantingAdmin'),
    revoke_admin: t('revokingAdmin'),
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          // A change without a confirmation is under way at the trigger, to which the menu returns
          // the focus: a pending `Button` keeps it (§18.5); a confirmed one is shown by its dialog.
          // While any change runs the trigger takes no press but keeps the focus: the state is the
          // rendered `Button`'s, as Base UI's menu trigger has no `focusableWhenDisabled`.
          render={
            <Button
              variant="ghost"
              size="icon"
              pending={atTrigger !== undefined}
              pendingMessage={atTrigger === undefined ? null : pendingMessages[atTrigger]}
              disabled={changeAccount.isPending}
              focusableWhenDisabled
            />
          }
          aria-label={t('actionsOf', { name })}
          aria-describedby={error.describedBy}
        >
          <EllipsisVerticalIcon aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {user.allowedActions.map((action) => (
            <DropdownMenuItem
              key={action}
              variant={action === 'deactivate' ? 'destructive' : 'default'}
              onClick={() => request(action)}
            >
              {t(CHANGES[action].label)}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <ControlError {...error.props} className={errorClassName} />
      {isConfirmingDeactivation && (
        <LazyConfirmDialog
          title={t('deactivateTitle', { name })}
          description={t('deactivateDescription')}
          confirmLabel={t('deactivateConfirm')}
          cancelLabel={t('cancel')}
          isDestructive
          isPending={changeAccount.isPending}
          pendingMessage={t('deactivating')}
          onConfirm={deactivate}
          onClose={() => setIsConfirmingDeactivation(false)}
        />
      )}
    </>
  );
}
