/**
 * Parse /timelines responses into the plan state the home screen shows.
 * The journey map is independent of AI; only Sam's week-by-week plan waits on it.
 */

export interface TimelineTask {
  title: string;
  priority: 'urgent' | 'this-week' | 'upcoming';
}
export interface TimelineWeek {
  weekLabel: string;
  phase: string;
  tasks: TimelineTask[];
}
export interface TimelineData {
  id: number;
  weddingId: number;
  generatedAt: string;
  tasks: TimelineWeek[];
}
export interface WeddingData {
  id: number;
  weddingDate: string | null;
  city: string;
  guestCount: number;
  style: string;
  /** Demo preview only — production API omits this. */
  eventType?: string;
  /** Demo preview only — guest of honor / expecting parent. */
  honoree?: string | null;
}

export type PlanStatus =
  | { kind: 'generating' }
  | { kind: 'failed'; retriesRemaining: number; error: string | null }
  | { kind: 'ready'; timeline: TimelineData };

export type TimelineApiPayload = {
  status: string;
  weddingId?: number;
  wedding?: WeddingData;
  timeline?: TimelineData;
  retriesRemaining?: number;
  error?: string | null;
};

/** Turn a timelines API body into wedding + plan, or null if there is no plan yet. */
export function planFromTimelineResponse(
  data: TimelineApiPayload,
): { wedding: WeddingData; plan: PlanStatus } | null {
  if (!data.wedding) return null;

  if (data.status === 'ready' && data.timeline) {
    return { wedding: data.wedding, plan: { kind: 'ready', timeline: data.timeline } };
  }

  if (data.status === 'failed') {
    return {
      wedding: data.wedding,
      plan: {
        kind: 'failed',
        retriesRemaining: data.retriesRemaining ?? 0,
        error: data.error ?? null,
      },
    };
  }

  // generating, or ready without a timeline row yet — still open the map.
  if (data.status === 'generating' || data.weddingId != null || data.wedding) {
    return { wedding: data.wedding, plan: { kind: 'generating' } };
  }

  return null;
}
