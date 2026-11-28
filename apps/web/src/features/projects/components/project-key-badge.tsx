import { Badge } from '@trybun/ui/components/badge';
import { Identifier } from '@trybun/ui/components/identifier';

/** The key of a project (`SUP`) next to its name: an outline badge with the key as an identifier. */
export function ProjectKeyBadge({ projectKey }: { projectKey: string }) {
  return (
    <Badge variant="outline">
      <Identifier>{projectKey}</Identifier>
    </Badge>
  );
}
