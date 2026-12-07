import type { GettingStartedItem } from '@trybun/contracts/administration';
import { Badge } from '@trybun/ui/components/badge';
import { Heading } from '@trybun/ui/components/heading';
import { Section } from '@trybun/ui/components/section';
import { Text } from '@trybun/ui/components/text';
import { CheckCircle2Icon, CircleIcon } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { helpHref } from '../../help/help-routes.js';
import { GETTING_STARTED_HELP } from '../help-pages.js';
import { TextLink } from '../../app-shell/components/text-link.js';

/**
 * The getting-started checklist of the Administrator panel (§15.6): one card per item with its
 * state and the help page that explains it. The API ticks the items from the configuration.
 */
export async function GettingStartedChecklist({ items }: { items: GettingStartedItem[] }) {
  const t = await getTranslations('administration');
  const done = items.filter((item) => item.isDone).length;
  return (
    <Section
      headingId="getting-started-title"
      title={t('gettingStarted')}
      description={
        done === items.length ? t('allDone') : t('progress', { done, total: items.length })
      }
      className="max-w-3xl"
    >
      <ul className="flex flex-col gap-3">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex gap-3 rounded-container border border-border bg-card p-4 text-card-foreground"
          >
            {item.isDone ? (
              <CheckCircle2Icon
                aria-hidden
                className="mt-0.5 size-icon-nav shrink-0 text-success"
              />
            ) : (
              <CircleIcon
                aria-hidden
                className="mt-0.5 size-icon-nav shrink-0 text-muted-foreground"
              />
            )}
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Heading level={3}>{t(`items.${item.id}.title`)}</Heading>
                <Badge variant={item.isDone ? 'success' : 'outline'}>
                  {item.isDone ? t('done') : t('toDo')}
                </Badge>
                {item.isOptional && <Badge variant="secondary">{t('optional')}</Badge>}
              </div>
              <Text className="text-muted-foreground">{t(`items.${item.id}.description`)}</Text>
              <TextLink href={helpHref(GETTING_STARTED_HELP[item.id])}>{t('howTo')}</TextLink>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}
