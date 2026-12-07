import { cn } from '@trybun/ui/lib/utils';

/**
 * The size of the icons of the header actions (`AppHeaderSlots`): 24 px, balanced with the 32 px
 * avatar of the user menu (#178). The buttons keep their 44 px touch targets. A module of its own,
 * so the lazily loaded slots import no other code of the header.
 */
export const APP_HEADER_ICON_CLASS_NAME = cn('size-icon-bar');
