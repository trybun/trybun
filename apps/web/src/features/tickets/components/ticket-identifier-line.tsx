import { Identifier } from '@trybun/ui/components/identifier';
import { Text } from '@trybun/ui/components/text';

/** The identifier above the title of a ticket, with its project where the view needs it. */
export function TicketIdentifierLine({
  identifier,
  projectName,
}: {
  identifier: string;
  projectName?: string;
}) {
  return (
    <Text className="text-muted-foreground">
      <Identifier>{identifier}</Identifier>
      {projectName !== undefined && <> · {projectName}</>}
    </Text>
  );
}
