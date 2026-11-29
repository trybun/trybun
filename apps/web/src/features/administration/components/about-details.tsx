import type { About } from '@trybun/contracts/administration';
import { getTranslations } from 'next-intl/server';
import { DescriptionItem, DescriptionList } from '../../app-shell/components/description-list.js';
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
      <DescriptionList>
        <DescriptionItem term={t('version')} data-testid="installed-version">
          {about.version}
        </DescriptionItem>
        <DescriptionItem term={t('license')}>
          <TextLink href={licenseHref(about.version)} inline>
            {t('licenseName')}
          </TextLink>
        </DescriptionItem>
      </DescriptionList>
    </Section>
  );
}
