/**
 * Client-side stand-in for /api when EXPO_PUBLIC_DEMO_MODE=1. Same paths and
 * shapes the real app uses; no network, Clerk, Postgres, or OpenAI.
 */

import { localToday } from '@/lib/journey';

export type DemoApiResult<T> =
  | { ok: true; data: T; status: number }
  | { ok: false; error: string; status: number };
import {
  demoAcceptInvite,
  demoAddMilestone,
  demoAddTask,
  demoCancelInvite,
  demoCreateInvite,
  demoCurrentTimeline,
  demoDatePreview,
  demoDeleteMilestone,
  demoDeleteTask,
  demoGenerate,
  demoJourney,
  demoMembers,
  demoPatchWedding,
  demoRemoveMember,
  demoRetryTimeline,
  demoTimelineById,
  demoUpdateMilestone,
  demoUpdateTask,
  demoUserMe,
} from '@/lib/demo/store';

function ok<T>(data: T, status = 200): DemoApiResult<T> {
  return { ok: true, data, status };
}

function fail<T = never>(error: string, status: number): DemoApiResult<T> {
  return { ok: false, error, status };
}

function parseBody(options: RequestInit): unknown {
  if (!options.body || typeof options.body !== 'string') return undefined;
  try {
    return JSON.parse(options.body);
  } catch {
    return undefined;
  }
}

function todayFromPath(path: string): string {
  const match = /[?&]today=(\d{4}-\d{2}-\d{2})/.exec(path);
  return match?.[1] ?? localToday();
}

function pathOnly(path: string): string {
  const q = path.indexOf('?');
  return q === -1 ? path : path.slice(0, q);
}

export async function demoFetch<T = unknown>(
  path: string,
  options: RequestInit = {},
): Promise<DemoApiResult<T>> {
  // Match real network latency just enough for loading states to flash.
  await new Promise((r) => setTimeout(r, 40));

  const method = (options.method ?? 'GET').toUpperCase();
  const body = parseBody(options) as Record<string, unknown> | undefined;
  const clean = pathOnly(path);
  const today = todayFromPath(path);

  if (clean === '/users/me' && method === 'POST') {
    return ok(demoUserMe() as T);
  }
  if (clean === '/users/me' && method === 'GET') {
    return ok(demoUserMe() as T);
  }

  if (clean === '/timelines/current' && method === 'GET') {
    return ok(demoCurrentTimeline() as T);
  }

  if (clean === '/timelines/generate' && method === 'POST') {
    const result = demoGenerate({
      weddingDate: (body?.weddingDate as string | null) ?? null,
      city: String(body?.city ?? ''),
      guestCount: Number(body?.guestCount ?? 0),
      style: String(body?.style ?? 'standard'),
      eventType: typeof body?.eventType === 'string' ? body.eventType : undefined,
      honoree: typeof body?.honoree === 'string' ? body.honoree : null,
    });
    return ok(result as T, 202);
  }

  const timelineRetryMatch = /^\/timelines\/(\d+)\/retry$/.exec(clean);
  if (timelineRetryMatch && method === 'POST') {
    const result = demoRetryTimeline(Number(timelineRetryMatch[1]));
    if ('error' in result) return fail(result.error, result.status);
    return ok(result as T, 202);
  }

  const timelineMatch = /^\/timelines\/(\d+)$/.exec(clean);
  if (timelineMatch && method === 'GET') {
    const data = demoTimelineById(Number(timelineMatch[1]));
    if (!data) return fail('Wedding not found', 404);
    const status = data.status === 'generating' ? 202 : 200;
    return ok(data as T, status);
  }

  if (clean === '/invites/accept' && method === 'POST') {
    const result = demoAcceptInvite(String(body?.code ?? ''));
    if ('error' in result) return fail(result.error, result.status);
    return ok(result as T);
  }

  const membersMatch = /^\/weddings\/(\d+)\/members$/.exec(clean);
  if (membersMatch && method === 'GET') {
    const result = demoMembers(Number(membersMatch[1]));
    if ('error' in result) return fail(result.error, result.status);
    return ok(result as T);
  }

  const removeMemberMatch = /^\/weddings\/(\d+)\/members\/(\d+)$/.exec(clean);
  if (removeMemberMatch && method === 'DELETE') {
    const result = demoRemoveMember(Number(removeMemberMatch[1]), Number(removeMemberMatch[2]));
    if ('error' in result) return fail(result.error, result.status);
    return ok(result as T);
  }

  const invitesMatch = /^\/weddings\/(\d+)\/invites$/.exec(clean);
  if (invitesMatch && method === 'POST') {
    const result = demoCreateInvite(Number(invitesMatch[1]));
    if ('error' in result) return fail(result.error, result.status);
    return ok(result as T, 201);
  }
  if (invitesMatch && method === 'DELETE') {
    const result = demoCancelInvite(Number(invitesMatch[1]));
    if ('error' in result) return fail(result.error, result.status);
    return ok(result as T);
  }

  const weddingMatch = /^\/weddings\/(\d+)$/.exec(clean);
  if (weddingMatch && method === 'PATCH') {
    const result = demoPatchWedding(
      Number(weddingMatch[1]),
      (body?.weddingDate as string | null) ?? null,
    );
    if ('error' in result) return fail(result.error, result.status);
    return ok(result as T);
  }

  const datePreviewMatch = /^\/weddings\/(\d+)\/milestones\/date-preview$/.exec(clean);
  if (datePreviewMatch && method === 'POST') {
    const result = demoDatePreview(
      Number(datePreviewMatch[1]),
      (body?.weddingDate as string | null) ?? null,
      today,
    );
    if ('error' in result) return fail(result.error, result.status);
    return ok(result as T);
  }

  const milestonesMatch = /^\/weddings\/(\d+)\/milestones$/.exec(clean);
  if (milestonesMatch && method === 'GET') {
    const result = demoJourney(Number(milestonesMatch[1]), today);
    if ('error' in result) return fail(result.error, result.status);
    return ok(result as T);
  }
  if (milestonesMatch && method === 'POST') {
    const result = demoAddMilestone(
      Number(milestonesMatch[1]),
      {
        title: String(body?.title ?? ''),
        notes: body?.notes as string | undefined,
        when: body?.when as { kind: 'date'; date: string } | { kind: 'phase'; phase: never },
      },
      today,
    );
    if ('error' in result) return fail(String(result.error), Number(result.status));
    return ok(result as T, 201);
  }

  const milestoneMatch = /^\/weddings\/(\d+)\/milestones\/(\d+)$/.exec(clean);
  if (milestoneMatch && method === 'PATCH') {
    const result = demoUpdateMilestone(
      Number(milestoneMatch[1]),
      Number(milestoneMatch[2]),
      {
        status: body?.status as 'todo' | 'done' | 'skipped' | undefined,
        title: body?.title as string | undefined,
        notes: body?.notes as string | null | undefined,
        when: body?.when as { kind: 'date'; date: string } | { kind: 'phase'; phase: never } | undefined,
      },
      today,
    );
    if ('error' in result) return fail(String(result.error), Number(result.status));
    return ok(result as T);
  }
  if (milestoneMatch && method === 'DELETE') {
    const result = demoDeleteMilestone(Number(milestoneMatch[1]), Number(milestoneMatch[2]), today);
    if ('error' in result) return fail(String(result.error), Number(result.status));
    return ok(result as T);
  }

  const tasksMatch = /^\/weddings\/(\d+)\/milestones\/(\d+)\/tasks$/.exec(clean);
  if (tasksMatch && method === 'POST') {
    const result = demoAddTask(
      Number(tasksMatch[1]),
      Number(tasksMatch[2]),
      String(body?.title ?? ''),
      today,
    );
    if ('error' in result) return fail(String(result.error), Number(result.status));
    return ok(result as T, 201);
  }

  const taskMatch = /^\/weddings\/(\d+)\/milestones\/(\d+)\/tasks\/(\d+)$/.exec(clean);
  if (taskMatch && method === 'PATCH') {
    const result = demoUpdateTask(
      Number(taskMatch[1]),
      Number(taskMatch[2]),
      Number(taskMatch[3]),
      { done: body?.done as boolean | undefined, title: body?.title as string | undefined },
      today,
    );
    if ('error' in result) return fail(String(result.error), Number(result.status));
    return ok(result as T);
  }
  if (taskMatch && method === 'DELETE') {
    const result = demoDeleteTask(
      Number(taskMatch[1]),
      Number(taskMatch[2]),
      Number(taskMatch[3]),
      today,
    );
    if ('error' in result) return fail(String(result.error), Number(result.status));
    return ok(result as T);
  }

  return fail(`Demo API has no handler for ${method} ${clean}`, 404);
}
