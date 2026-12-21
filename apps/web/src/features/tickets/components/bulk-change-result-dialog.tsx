'use client';

import type { BulkChangeResult, TicketListItem } from '@trybun/contracts/tickets';
import { Button } from '@trybun/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@trybun/ui/components/dialog';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from '@trybun/ui/components/drawer';
import { FormError } from '@trybun/ui/components/field';
import { Identifier } from '@trybun/ui/components/identifier';
import { Text } from '@trybun/ui/components/text';
import { TABLET_MEDIA_QUERY, useMediaQuery } from '@trybun/ui/hooks/use-media-query';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { useErrorMessage } from '../../../lib/errors/error-message.js';
import {
  ListRow,
  RowContent,
  RowDescription,
  RowList,
  RowTitle,
} from '../../app-shell/components/list-row.js';

/** A ticket a bulk change did not change, with the result that says why. */
export interface UnchangedTicket {
  ticket: Pick<TicketListItem, 'id' | 'identifier' | 'title'>;
  result: Exclude<BulkChangeResult, { status: 200 }>;
}

/** The reason of a result as the dialog names it (§8.1, S1-13 Q1). */
function useReason() {
  const t = useTranslations('tickets.list.bulk.reasons');
  const errorMessage = useErrorMessage();
  return ({ status, code }: UnchangedTicket['result']) => {
    if (code === 'project.archived') {
      return t('archived');
    }
    if (status === 412 || status === 403 || status === 404) {
      return t(String(status) as '412' | '403' | '404');
    }
    return errorMessage(code);
  };
}

/**
 * The result of a bulk change that did not change every ticket (§8.1): "19 of 20 tickets
 * updated" and each unchanged ticket with its identifier, title and reason. **Reload and retry**
 * reads the list again and repeats the change on them – a dialog from the tablet width on, a
 * bottom sheet on phones. A retry refused as a whole shows its error inside (`FormError`), as every
 * dialog keeps its failure (§18 situation map, item 7). Open while it is rendered.
 */
export function BulkChangeResultDialog({
  changed,
  total,
  unchanged,
  left,
  isRetrying,
  isBusy,
  error,
  onRetry,
  onClose,
}: {
  changed: number;
  total: number;
  unchanged: UnchangedTicket[];
  /** How many selected tickets a retry dropped, as they left the list. */
  left: number;
  /** Whether the press of Reload and retry is under way. */
  isRetrying: boolean;
  /** Whether the list is read or changed otherwise, which a retry waits for. */
  isBusy: boolean;
  /** The message of a retry refused as a whole, `null` without one. */
  error: string | null;
  onRetry: () => void;
  onClose: () => void;
}) {
  const t = useTranslations('tickets.list.bulk');
  const reasonOf = useReason();
  const isSheet = !useMediaQuery(TABLET_MEDIA_QUERY);
  const onOpenChange = (open: boolean) => {
    if (!open) {
      onClose();
    }
  };
  const title = t('resultTitle', { changed, total });
  const body: ReactNode = (
    <div className="flex min-h-0 flex-col gap-3 overflow-y-auto">
      {left > 0 && <Text>{t('left', { count: left })}</Text>}
      <RowList>
        {unchanged.map(({ ticket, result }) => (
          <ListRow key={ticket.id}>
            <RowContent>
              <RowTitle wrap>
                <Identifier>{ticket.identifier}</Identifier> {ticket.title}
              </RowTitle>
              <RowDescription>{reasonOf(result)}</RowDescription>
            </RowContent>
          </ListRow>
        ))}
      </RowList>
      {error !== null && <FormError>{error}</FormError>}
    </div>
  );
  const actions = (
    <>
      {/* No closing while the retry is sent (§18 situation map, question 22). */}
      <Button
        type="button"
        variant="outline"
        disabled={isRetrying}
        focusableWhenDisabled
        onClick={onClose}
      >
        {t('close')}
      </Button>
      {/* Nothing is left to retry once every unchanged ticket left the list. */}
      {unchanged.length > 0 && (
        <Button
          type="button"
          // Takes no press while the list is read or changed otherwise, but keeps the focus (§18.5).
          disabled={isBusy}
          focusableWhenDisabled
          pending={isRetrying}
          pendingMessage={t('retrying')}
          onClick={onRetry}
        >
          {t('retry')}
        </Button>
      )}
    </>
  );
  if (isSheet) {
    return (
      <Drawer defaultOpen isBusy={isRetrying} onOpenChange={onOpenChange}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{title}</DrawerTitle>
            <DrawerDescription>{t('resultDescription')}</DrawerDescription>
          </DrawerHeader>
          <div className="flex min-h-0 flex-col px-4">{body}</div>
          <DrawerFooter>{actions}</DrawerFooter>
        </DrawerContent>
      </Drawer>
    );
  }
  return (
    <Dialog defaultOpen isBusy={isRetrying} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{t('resultDescription')}</DialogDescription>
        </DialogHeader>
        {body}
        <DialogFooter>{actions}</DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
