import { Text } from '@trybun/ui/components/text';
import Link from 'next/link';
import { helpHref } from '../help-routes.js';

/** A link to a help page with its title and description. */
export function HelpTopicLink({
  slug,
  title,
  description,
}: {
  slug: string;
  title: string;
  description: string;
}) {
  return (
    <Link
      href={helpHref(slug)}
      className="flex min-h-11 flex-col justify-center gap-0.5 rounded-control px-3 py-2 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <Text render={<span />} variant="body-reading" className="font-medium">
        {title}
      </Text>
      <Text render={<span />} className="text-muted-foreground">
        {description}
      </Text>
    </Link>
  );
}
