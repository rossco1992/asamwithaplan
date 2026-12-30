/**
 * In-memory wedding state for the browser preview. Mirrors the API shapes the
 * mobile app already talks to; nothing here reaches a network.
 */

import {
  getDemoEventType,
  isDemoEventTypeId,
  type DemoEventTypeId,
  type DemoTimelineWeek as EventTimelineWeek,
} from '@/lib/demo/eventTypes';
import type { MilestoneTemplate } from '@/lib/demo/templates';
import {
  buildJourney,
  getPhase,
  previewDateChange,
  type MilestoneInput,
  type MilestoneStatus,
  type PhaseKey,
} from '@/lib/demo/schedule';
import { localToday } from '@/lib/journey';
import type { Couple, CoupleMember, DatePreview, Invite } from '@/lib/couple';

export type DemoIdentity = 'sam' | 'alex';

export interface DemoWedding {
  id: number;
  weddingDate: string | null;
  city: string;
  guestCount: number;
  style: string;
  ownerId: number;
  partnerId: number | null;
  /** Demo-only event kind; production payloads omit this. */
  eventType: DemoEventTypeId;
  /** Guest of honor / expecting parent for non-wedding events. */
  honoree: string | null;
}

export interface DemoTimelineWeek {
  weekLabel: string;
  phase: string;
  tasks: { title: string; priority: 'urgent' | 'this-week' | 'upcoming' }[];
}

export interface DemoTimeline {
  id: number;
  weddingId: number;
  generatedAt: string;
  tasks: DemoTimelineWeek[];
}

interface DemoMilestone extends MilestoneInput {
  fixedDate: string | null;
}

interface PendingInvite {
  code: string;
  expiresAt: string;
  weddingId: number;
}

/** Mirrors api-server MAX_TIMELINE_RETRIES for the preview retry button. */
export const DEMO_MAX_TIMELINE_RETRIES = 10;

interface DemoState {
  identity: DemoIdentity;
  wedding: DemoWedding | null;
  timeline: DemoTimeline | null;
  /** 'none' | 'generating' | 'ready' | 'failed' */
  status: 'none' | 'generating' | 'ready' | 'failed';
  milestones: DemoMilestone[];
  invite: PendingInvite | null;
  nextMilestoneId: number;
  nextTaskId: number;
  generatingUntil: number | null;
  retryCount: number;
  generationError: string | null;
}

const SAM = { id: 1, firstName: 'Sam' };
const ALEX = { id: 2, firstName: 'Alex' };

/** Well-known code for joining the sample partner wedding without onboarding. */
export const DEMO_JOIN_CODE = 'DEMOJOIN';

function seedMilestones(
  startId: number,
  templates: readonly MilestoneTemplate[],
): { milestones: DemoMilestone[]; nextId: number; nextTaskId: number } {
  let taskId = 1000;
  const milestones: DemoMilestone[] = templates.map((template, index) => {
    const id = startId + index;
    const tasks = template.tasks.map((title) => {
      const task = { id: taskId++, title, done: false };
      return task;
    });
    return {
      id,
      templateKey: template.key,
      title: template.title,
      notes: null,
      isCustom: false,
      schedule: 'relative' as const,
      offsetWeeks: template.offsetWeeks,
      fixedDate: null,
      status: 'todo' as MilestoneStatus,
      tasks,
    };
  });
  // Mark the first two as done so the map shows progress out of the box.
  if (milestones[0]) {
    milestones[0].status = 'done';
    milestones[0].tasks = milestones[0].tasks.map((t, i) => ({ ...t, done: i < 2 }));
  }
  if (milestones[1]) {
    milestones[1].status = 'done';
    milestones[1].tasks = milestones[1].tasks.map((t) => ({ ...t, done: true }));
  }
  return {
    milestones,
    nextId: startId + milestones.length,
    nextTaskId: taskId,
  };
}

function sampleTimeline(weddingId: number, weeks: EventTimelineWeek[]): DemoTimeline {
  return {
    id: weddingId * 10,
    weddingId,
    generatedAt: new Date().toISOString(),
    tasks: weeks.map((week) => ({
      weekLabel: week.weekLabel,
      phase: week.phase,
      tasks: week.tasks.map((task) => ({ ...task })),
    })),
  };
}

function defaultWeddingDate(): string {
  const d = new Date();
  d.setMonth(d.getMonth() + 10);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function createInitialState(): DemoState {
  return {
    identity: 'sam',
    wedding: null,
    timeline: null,
    status: 'none',
    milestones: [],
    invite: null,
    nextMilestoneId: 100,
    nextTaskId: 1000,
    generatingUntil: null,
    retryCount: 0,
    generationError: null,
  };
}

let state: DemoState = createInitialState();

export function resetDemoState(): void {
  state = createInitialState();
}

/** Test helper: finish the short generating flash immediately. */
export function demoForceReady(): void {
  if (state.status === 'generating') {
    state.status = 'ready';
    state.generatingUntil = null;
    state.generationError = null;
  }
}

/** Demo/browser helper: mark Sam's plan as failed so retry UI can be exercised. */
export function demoForceFail(error = 'provider timeout'): void {
  if (!state.wedding || state.status === 'none') return;
  state.status = 'failed';
  state.generatingUntil = null;
  state.generationError = error;
  // Keep the sample timeline around so retry can "succeed" into ready.
  if (!state.timeline) {
    const cfg = getDemoEventType(state.wedding.eventType);
    state.timeline = sampleTimeline(state.wedding.id, cfg.sampleTimeline);
  }
}

export function getDemoIdentity(): DemoIdentity {
  return state.identity;
}

export function setDemoIdentity(identity: DemoIdentity): void {
  state.identity = identity;
}

export function currentUser() {
  return state.identity === 'sam' ? SAM : ALEX;
}

function ensureGeneratingReady(): void {
  if (state.status === 'generating' && state.generatingUntil != null && Date.now() >= state.generatingUntil) {
    state.status = 'ready';
    state.generatingUntil = null;
  }
}

/** True when the selected demo identity still belongs to the shared plan. */
function identityIsMember(): boolean {
  if (!state.wedding || state.status === 'none') return false;
  const you = currentUser();
  return you.id === state.wedding.ownerId || you.id === state.wedding.partnerId;
}

export function demoUserMe(): { id: number; firstName: string } {
  return currentUser();
}

export function demoCurrentTimeline(): {
  status: string;
  weddingId?: number;
  timeline?: DemoTimeline;
  wedding?: DemoWedding;
  retriesRemaining?: number;
  retriesUsed?: number;
  error?: string | null;
} {
  ensureGeneratingReady();
  if (!identityIsMember() || !state.wedding) return { status: 'none' };
  if (state.status === 'generating') {
    return { status: 'generating', weddingId: state.wedding.id, wedding: state.wedding };
  }
  if (state.status === 'failed') {
    return {
      status: 'failed',
      weddingId: state.wedding.id,
      wedding: state.wedding,
      retriesRemaining: Math.max(0, DEMO_MAX_TIMELINE_RETRIES - state.retryCount),
      retriesUsed: state.retryCount,
      error: state.generationError,
    };
  }
  return {
    status: 'ready',
    weddingId: state.wedding.id,
    timeline: state.timeline!,
    wedding: state.wedding,
  };
}

export function demoTimelineById(weddingId: number): {
  status: string;
  timeline?: DemoTimeline;
  wedding?: DemoWedding;
  weddingId?: number;
  retriesRemaining?: number;
  retriesUsed?: number;
  error?: string | null;
} | null {
  ensureGeneratingReady();
  if (!identityIsMember() || !state.wedding || state.wedding.id !== weddingId) return null;
  if (state.status === 'generating') {
    return { status: 'generating', weddingId: state.wedding.id, wedding: state.wedding };
  }
  if (state.status === 'failed') {
    return {
      status: 'failed',
      weddingId: state.wedding.id,
      wedding: state.wedding,
      retriesRemaining: Math.max(0, DEMO_MAX_TIMELINE_RETRIES - state.retryCount),
      retriesUsed: state.retryCount,
      error: state.generationError,
    };
  }
  return { status: 'ready', timeline: state.timeline!, wedding: state.wedding };
}

export function demoRetryTimeline(weddingId: number):
  | { weddingId: number; status: string }
  | { error: string; status: number } {
  if (!identityIsMember() || !state.wedding || state.wedding.id !== weddingId) {
    return { error: 'Wedding not found', status: 404 };
  }
  if (state.status !== 'failed') {
    return { error: 'Timeline is not in a failed state', status: 409 };
  }
  if (state.retryCount >= DEMO_MAX_TIMELINE_RETRIES) {
    return { error: 'Maximum retries reached. Please contact support.', status: 429 };
  }
  state.retryCount += 1;
  state.status = 'generating';
  state.generationError = null;
  // Short flash then ready — same path as a successful generate.
  state.generatingUntil = Date.now() + 800;
  return { weddingId, status: 'generating' };
}

export function demoGenerate(input: {
  weddingDate: string | null;
  city: string;
  guestCount: number;
  style: string;
  eventType?: string;
  honoree?: string | null;
}): { weddingId: number; status: string } {
  const weddingId = 1;
  const eventType: DemoEventTypeId = isDemoEventTypeId(input.eventType) ? input.eventType : 'wedding';
  const cfg = getDemoEventType(eventType);
  const seeded = seedMilestones(100, cfg.milestones);
  state.wedding = {
    id: weddingId,
    // Keep an explicit "not decided yet" so the map can show the no-date journey.
    weddingDate: input.weddingDate,
    city: input.city,
    guestCount: input.guestCount,
    style: input.style,
    ownerId: SAM.id,
    partnerId: null,
    eventType,
    honoree: input.honoree?.trim() ? input.honoree.trim() : null,
  };
  state.milestones = seeded.milestones;
  state.nextMilestoneId = seeded.nextId;
  state.nextTaskId = seeded.nextTaskId;
  state.timeline = sampleTimeline(weddingId, cfg.sampleTimeline);
  state.invite = null;
  state.identity = 'sam';
  // Brief generating flash so the real UI path is exercised.
  state.status = 'generating';
  state.generatingUntil = Date.now() + 1200;
  state.retryCount = 0;
  state.generationError = null;
  return { weddingId, status: 'generating' };
}

export function demoAcceptInvite(code: string): { weddingId: number } | { error: string; status: number } {
  const cleaned = code.toUpperCase().replace(/[^A-Z0-9]/g, '');

  // Pre-seeded partner join: no prior wedding required.
  if (cleaned === DEMO_JOIN_CODE) {
    if (identityIsMember()) {
      return { error: 'You already have a wedding plan', status: 409 };
    }
    // Alex left earlier: rejoin the retained plan instead of wiping Sam's work.
    if (state.wedding && state.status !== 'none') {
      state.wedding.partnerId = ALEX.id;
      state.invite = null;
      state.identity = 'alex';
      return { weddingId: state.wedding.id };
    }
    const weddingId = 1;
    const cfg = getDemoEventType('wedding');
    const seeded = seedMilestones(100, cfg.milestones);
    state.wedding = {
      id: weddingId,
      weddingDate: defaultWeddingDate(),
      city: 'Brooklyn',
      guestCount: 80,
      style: 'standard',
      ownerId: SAM.id,
      partnerId: ALEX.id,
      eventType: 'wedding',
      honoree: null,
    };
    state.milestones = seeded.milestones;
    state.nextMilestoneId = seeded.nextId;
    state.nextTaskId = seeded.nextTaskId;
    state.timeline = sampleTimeline(weddingId, cfg.sampleTimeline);
    state.invite = null;
    state.status = 'ready';
    state.generatingUntil = null;
    state.identity = 'alex';
    return { weddingId };
  }

  if (!state.invite || state.invite.code !== cleaned) {
    return { error: 'That invite code is not valid', status: 404 };
  }
  if (new Date(state.invite.expiresAt).getTime() < Date.now()) {
    return { error: 'That invite has expired', status: 410 };
  }
  if (!state.wedding) {
    return { error: 'That invite code is not valid', status: 404 };
  }
  state.wedding.partnerId = ALEX.id;
  state.invite = null;
  state.identity = 'alex';
  return { weddingId: state.wedding.id };
}

export function demoMembers(weddingId: number): Couple | { error: string; status: number } {
  if (!identityIsMember() || !state.wedding || state.wedding.id !== weddingId) {
    return { error: 'Wedding not found', status: 404 };
  }
  const you = currentUser();
  const members: CoupleMember[] = [
    {
      id: SAM.id,
      role: 'owner',
      firstName: SAM.firstName,
      isYou: you.id === SAM.id,
    },
  ];
  if (state.wedding.partnerId) {
    members.push({
      id: ALEX.id,
      role: 'partner',
      firstName: ALEX.firstName,
      isYou: you.id === ALEX.id,
    });
  }
  return {
    members,
    canInvite: !state.wedding.partnerId && you.id === state.wedding.ownerId,
    pendingInvite: state.invite
      ? { expiresAt: state.invite.expiresAt }
      : null,
  };
}

export function demoCreateInvite(weddingId: number): Invite | { error: string; status: number } {
  if (!identityIsMember() || !state.wedding || state.wedding.id !== weddingId) {
    return { error: 'Wedding not found', status: 404 };
  }
  if (currentUser().id !== state.wedding.ownerId) {
    return { error: 'Only the plan owner can invite', status: 403 };
  }
  if (state.wedding.partnerId) {
    return { error: 'A partner has already joined', status: 409 };
  }
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  state.invite = { code: 'SAMPLAN1', expiresAt, weddingId };
  return { code: state.invite.code, expiresAt };
}

export function demoCancelInvite(weddingId: number): { ok: true } | { error: string; status: number } {
  if (!identityIsMember() || !state.wedding || state.wedding.id !== weddingId) {
    return { error: 'Wedding not found', status: 404 };
  }
  state.invite = null;
  return { ok: true };
}

export function demoRemoveMember(
  weddingId: number,
  memberId: number,
): { ok: true } | { error: string; status: number } {
  if (!identityIsMember() || !state.wedding || state.wedding.id !== weddingId) {
    return { error: 'Wedding not found', status: 404 };
  }
  const you = currentUser();
  // Partner leaving, or owner removing partner. The shared plan stays with Sam.
  if (memberId === ALEX.id && state.wedding.partnerId === ALEX.id) {
    if (you.id !== ALEX.id && you.id !== state.wedding.ownerId) {
      return { error: 'Member not found', status: 404 };
    }
    state.wedding.partnerId = null;
    state.invite = null;
    return { ok: true };
  }
  if (memberId === SAM.id) {
    return { error: 'The owner cannot leave this way', status: 409 };
  }
  return { error: 'Member not found', status: 404 };
}

export function demoPatchWedding(
  weddingId: number,
  weddingDate: string | null,
): { wedding: { weddingDate: string | null } } | { error: string; status: number } {
  if (!identityIsMember() || !state.wedding || state.wedding.id !== weddingId) {
    return { error: 'Wedding not found', status: 404 };
  }
  state.wedding.weddingDate = weddingDate;
  return { wedding: { weddingDate } };
}

export function demoJourney(weddingId: number, today = localToday()) {
  if (!identityIsMember() || !state.wedding || state.wedding.id !== weddingId) {
    return { error: 'Wedding not found', status: 404 } as const;
  }
  return buildJourney(state.milestones, state.wedding.weddingDate, today);
}

export function demoDatePreview(
  weddingId: number,
  weddingDate: string | null,
  today = localToday(),
): DatePreview | { error: string; status: number } {
  if (!identityIsMember() || !state.wedding || state.wedding.id !== weddingId) {
    return { error: 'Wedding not found', status: 404 };
  }
  const preview = previewDateChange(
    state.milestones,
    state.wedding.weddingDate,
    weddingDate,
    today,
  );
  return {
    moved: preview.moved,
    fixedAfterWedding: preview.fixedAfterWedding,
    nowOverdue: preview.nowOverdue.map(({ id, title }) => ({ id, title })),
  };
}

type When = { kind: 'date'; date: string } | { kind: 'phase'; phase: PhaseKey };

function scheduleFor(when: When) {
  if (when.kind === 'date') {
    return { schedule: 'fixed' as const, fixedDate: when.date, offsetWeeks: null };
  }
  return {
    schedule: 'relative' as const,
    offsetWeeks: getPhase(when.phase).defaultOffsetWeeks,
    fixedDate: null,
  };
}

export function demoAddMilestone(
  weddingId: number,
  input: { title: string; notes?: string; when: When },
  today = localToday(),
) {
  if (!identityIsMember() || !state.wedding || state.wedding.id !== weddingId) {
    return { error: 'Wedding not found', status: 404 } as const;
  }
  const customCount = state.milestones.filter((m) => m.isCustom).length;
  if (customCount >= 100) {
    return { error: 'You can add up to 100 milestones of your own', status: 409 } as const;
  }
  const id = state.nextMilestoneId++;
  state.milestones.push({
    id,
    templateKey: null,
    title: input.title,
    notes: input.notes ?? null,
    isCustom: true,
    status: 'todo',
    tasks: [],
    ...scheduleFor(input.when),
  });
  return { milestoneId: id, journey: buildJourney(state.milestones, state.wedding.weddingDate, today) };
}

export function demoUpdateMilestone(
  weddingId: number,
  milestoneId: number,
  patch: { status?: MilestoneStatus; title?: string; notes?: string | null; when?: When },
  today = localToday(),
) {
  if (!identityIsMember() || !state.wedding || state.wedding.id !== weddingId) {
    return { error: 'Wedding not found', status: 404 } as const;
  }
  const milestone = state.milestones.find((m) => m.id === milestoneId);
  if (!milestone) return { error: 'Milestone not found', status: 404 } as const;
  if (patch.status !== undefined) milestone.status = patch.status;
  if (patch.title !== undefined) milestone.title = patch.title;
  if (patch.notes !== undefined) milestone.notes = patch.notes;
  if (patch.when !== undefined) Object.assign(milestone, scheduleFor(patch.when));
  return { journey: buildJourney(state.milestones, state.wedding.weddingDate, today) };
}

export function demoDeleteMilestone(weddingId: number, milestoneId: number, today = localToday()) {
  if (!identityIsMember() || !state.wedding || state.wedding.id !== weddingId) {
    return { error: 'Wedding not found', status: 404 } as const;
  }
  const milestone = state.milestones.find((m) => m.id === milestoneId);
  if (!milestone) return { error: 'Milestone not found', status: 404 } as const;
  if (!milestone.isCustom) {
    return { error: 'Starter milestones can be skipped, not deleted', status: 409 } as const;
  }
  state.milestones = state.milestones.filter((m) => m.id !== milestoneId);
  return { journey: buildJourney(state.milestones, state.wedding.weddingDate, today) };
}

export function demoAddTask(
  weddingId: number,
  milestoneId: number,
  title: string,
  today = localToday(),
) {
  if (!identityIsMember() || !state.wedding || state.wedding.id !== weddingId) {
    return { error: 'Wedding not found', status: 404 } as const;
  }
  const milestone = state.milestones.find((m) => m.id === milestoneId);
  if (!milestone) return { error: 'Milestone not found', status: 404 } as const;
  if (milestone.tasks.length >= 30) {
    return { error: 'A milestone can hold up to 30 tasks', status: 409 } as const;
  }
  milestone.tasks.push({ id: state.nextTaskId++, title, done: false });
  return { journey: buildJourney(state.milestones, state.wedding.weddingDate, today) };
}

export function demoUpdateTask(
  weddingId: number,
  milestoneId: number,
  taskId: number,
  patch: { done?: boolean; title?: string },
  today = localToday(),
) {
  if (!identityIsMember() || !state.wedding || state.wedding.id !== weddingId) {
    return { error: 'Wedding not found', status: 404 } as const;
  }
  const milestone = state.milestones.find((m) => m.id === milestoneId);
  if (!milestone) return { error: 'Milestone not found', status: 404 } as const;
  const task = milestone.tasks.find((t) => t.id === taskId);
  if (!task) return { error: 'Task not found', status: 404 } as const;
  if (patch.done !== undefined) task.done = patch.done;
  if (patch.title !== undefined) task.title = patch.title;
  return { journey: buildJourney(state.milestones, state.wedding.weddingDate, today) };
}

export function demoDeleteTask(
  weddingId: number,
  milestoneId: number,
  taskId: number,
  today = localToday(),
) {
  if (!identityIsMember() || !state.wedding || state.wedding.id !== weddingId) {
    return { error: 'Wedding not found', status: 404 } as const;
  }
  const milestone = state.milestones.find((m) => m.id === milestoneId);
  if (!milestone) return { error: 'Milestone not found', status: 404 } as const;
  milestone.tasks = milestone.tasks.filter((t) => t.id !== taskId);
  return { journey: buildJourney(state.milestones, state.wedding.weddingDate, today) };
}

/**
 * Flip between Sam and Alex. If an invite is pending, accepting it as Alex so
 * the partner flow can be clicked through in one browser.
 */
export function demoSwitchPartnerView(): { ok: true; identity: DemoIdentity } | { error: string } {
  if (!state.wedding) {
    return { error: 'Start or join a plan first' };
  }
  // After Alex leaves, returning to Sam should restore the owner's plan.
  if (state.identity === 'alex') {
    state.identity = 'sam';
    return { ok: true, identity: 'sam' };
  }
  if (!state.wedding.partnerId) {
    if (!state.invite) {
      return { error: 'Create an invite from the couple sheet, or join with DEMOJOIN' };
    }
    state.wedding.partnerId = ALEX.id;
    state.invite = null;
  }
  state.identity = 'alex';
  return { ok: true, identity: 'alex' };
}
