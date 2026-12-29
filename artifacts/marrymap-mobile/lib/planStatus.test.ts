import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { planFromTimelineResponse } from './planStatus.ts';

const wedding = {
  id: 7,
  weddingDate: '2027-06-12',
  city: 'Brooklyn',
  guestCount: 80,
  style: 'standard',
};

const timeline = {
  id: 1,
  weddingId: 7,
  generatedAt: '2026-03-01T00:00:00.000Z',
  tasks: [{ weekLabel: 'Week 1', phase: 'Now', tasks: [{ title: 'Book venue', priority: 'urgent' as const }] }],
};

describe('planFromTimelineResponse', () => {
  test('opens the map while AI is still generating', () => {
    const resolved = planFromTimelineResponse({
      status: 'generating',
      weddingId: 7,
      wedding,
    });
    assert.ok(resolved);
    assert.equal(resolved.wedding.id, 7);
    assert.equal(resolved.plan.kind, 'generating');
  });

  test('surfaces a failed plan with retry budget instead of trapping on a spinner', () => {
    const resolved = planFromTimelineResponse({
      status: 'failed',
      weddingId: 7,
      wedding,
      retriesRemaining: 8,
      error: 'provider timeout',
    });
    assert.ok(resolved);
    assert.equal(resolved.plan.kind, 'failed');
    if (resolved.plan.kind !== 'failed') return;
    assert.equal(resolved.plan.retriesRemaining, 8);
    assert.equal(resolved.plan.error, 'provider timeout');
  });

  test('returns the timeline when ready', () => {
    const resolved = planFromTimelineResponse({
      status: 'ready',
      weddingId: 7,
      wedding,
      timeline,
    });
    assert.ok(resolved);
    assert.equal(resolved.plan.kind, 'ready');
    if (resolved.plan.kind !== 'ready') return;
    assert.equal(resolved.plan.timeline.id, 1);
  });

  test('returns null when there is no wedding yet', () => {
    assert.equal(planFromTimelineResponse({ status: 'none' }), null);
  });
});
