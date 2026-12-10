import {
  activityEventChangeDataSchema,
  activityEventCommentDataSchema,
  activityEventTicketSnapshotSchema,
} from '@trybun/contracts/activity-events';
import { z } from 'zod';

/**
 * A snapshot as an event stores it (§4.5): the ID and the name at the time of the change, of a
 * person or a file, and nothing else – what a person's reference says now (`isAnonymized`,
 * `githubLogin`) is read when the event is read, never stored in the immutable event (#727).
 */
const storedSnapshotSchema = z.strictObject({
  id: z.uuid(),
  displayName: z.string().nullable(),
});

const storedTicketSnapshotSchema = z.strictObject(activityEventTicketSnapshotSchema.shape);

const storedValueSchema = z.union([
  z.string(),
  storedSnapshotSchema,
  storedTicketSnapshotSchema,
  z.null(),
]);

/**
 * The data of an event as it is written (§4.5): strict, so a field of a response – the reference
 * of a person, an internal field of a ticket – that reaches a writer is refused instead of being
 * stored for good.
 */
export const storedActivityEventDataSchema = z.union([
  z.strictObject({
    ...activityEventChangeDataSchema.shape,
    from: storedValueSchema,
    to: storedValueSchema,
    duplicateOf: storedTicketSnapshotSchema.nullable().optional(),
  }),
  z.strictObject(activityEventCommentDataSchema.shape),
]);
export type StoredActivityEventData = z.infer<typeof storedActivityEventDataSchema>;

/** A person or a file as an event stores them. */
export type StoredSnapshot = z.infer<typeof storedSnapshotSchema>;
