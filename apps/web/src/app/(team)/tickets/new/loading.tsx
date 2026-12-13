import { getTranslations } from 'next-intl/server';
import {
  FormSkeleton,
  PageSkeleton,
  PageSkeletonHeader,
} from '../../../../features/app-shell/components/page-skeleton.js';

/**
 * The form of a new ticket loading: its heading and its fields – project, type and title, the
 * description, priority and assignee (§18.5).
 */
export default async function Loading() {
  const t = await getTranslations('tickets.form');
  return (
    <PageSkeleton width="readable">
      <PageSkeletonHeader title={t('heading')} />
      <FormSkeleton fields={3} fieldsAfter={2} />
    </PageSkeleton>
  );
}
