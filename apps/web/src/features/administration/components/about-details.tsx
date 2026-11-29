import type { About } from '@trybun/contracts/administration';
import { Heading } from '@trybun/ui/components/heading';
import { getTranslations } from 'next-intl/server';
import { TextLink } from '../../app-shell/components/text-link.js';

/** The license text in the repository of the release that is installed. */
function licenseHref(version: string): string {
  return `https://github.com/trybun/trybun/blob/v${version}/LICENSE`;
}

/** The "About" page of the Administrator panel (§15.4): the installed version and the license. */
export async function AboutDetails({ about }: { about: About }) {
  const t = await getTranslations('administration');
  return (
    <section aria-labelledby="about-title" className="flex max-w-3xl flex-col gap-4">
      <Heading level={2} id="about-title">
        {t('about')}
      </Heading>
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm">
        <dt className="text-muted-foreground">{t('version')}</dt>
        <dd className="font-medium" data-testid="installed-version">
          {about.version}
        </dd>
        <dt className="text-muted-foreground">{t('license')}</dt>
        <dd>
          <TextLink href={licenseHref(about.version)} inline>
            {t('licenseName')}
          </TextLink>
        </dd>
      </dl>
    </section>
  );
}
