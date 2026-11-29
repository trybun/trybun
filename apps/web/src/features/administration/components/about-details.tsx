import type { About } from '@trybun/contracts/administration';
import { getTranslations } from 'next-intl/server';
import { TextLink } from '../../app-shell/components/text-link.js';
import { Section } from '../../app-shell/components/section.js';

/** The license text in the repository of the release that is installed. */
function licenseHref(version: string): string {
  return `https://github.com/trybun/trybun/blob/v${version}/LICENSE`;
}

/** The "About" page of the Administrator panel (§15.4): the installed version and the license. */
export async function AboutDetails({ about }: { about: About }) {
  const t = await getTranslations('administration');
  return (
    <Section id="about-title" title={t('about')} className="max-w-3xl">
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
    </Section>
  );
}
