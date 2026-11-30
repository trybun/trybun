import { Text } from '@trybun/ui/components/text';
import { useTranslations } from 'next-intl';

/**
 * The mark of an edited text – a comment or the description of a ticket (Rule 6, §6.1): "edited"
 * as muted UI text. With `onShowHistory`, for those who may read the earlier versions, it is a
 * button that opens them.
 */
export function EditedMark({ onShowHistory }: { onShowHistory?: () => void }) {
  const t = useTranslations('comments');
  if (onShowHistory === undefined) {
    return (
      <Text render={<span />} className="text-muted-foreground">
        {t('edited')}
      </Text>
    );
  }
  return (
    <button
      type="button"
      className="min-h-11 type-body text-muted-foreground underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden xl:pointer-fine:min-h-0"
      aria-label={t('showHistory')}
      onClick={onShowHistory}
    >
      {t('edited')}
    </button>
  );
}
