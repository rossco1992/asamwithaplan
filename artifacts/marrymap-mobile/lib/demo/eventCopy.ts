/**
 * Resolve event-facing copy. In production (no eventType) this always returns
 * wedding wording. Demo sets eventType on the wedding payload.
 */

import { getDemoEventType, type DemoEventCopy, type DemoEventTypeId } from '@/lib/demo/eventTypes';

export function eventCopyFor(eventType?: string | null): DemoEventCopy {
  return getDemoEventType(eventType as DemoEventTypeId | undefined).copy;
}
