import assert from 'node:assert/strict';
import { describe, test, beforeEach } from 'node:test';
import {
  DEMO_JOIN_CODE,
  DEMO_MAX_TIMELINE_RETRIES,
  demoAcceptInvite,
  demoAddTask,
  demoCreateInvite,
  demoCurrentTimeline,
  demoForceFail,
  demoForceReady,
  demoGenerate,
  demoJourney,
  demoMembers,
  demoPatchWedding,
  demoRemoveMember,
  demoRetryTimeline,
  demoSwitchPartnerView,
  demoTimelineById,
  demoUpdateMilestone,
  resetDemoState,
  setDemoIdentity,
} from './store.ts';

describe('demo store', () => {
  beforeEach(() => {
    resetDemoState();
  });

  test('generate seeds a journey and becomes ready after the flash', () => {
    const created = demoGenerate({
      weddingDate: '2027-06-12',
      city: 'Brooklyn',
      guestCount: 80,
      style: 'standard',
    });
    assert.equal(created.status, 'generating');
    assert.equal(demoCurrentTimeline().status, 'generating');

    demoForceReady();
    const current = demoCurrentTimeline();
    assert.equal(current.status, 'ready');
    assert.ok(current.wedding);
    assert.ok(current.timeline);

    const journey = demoJourney(created.weddingId, '2026-03-01');
    assert.ok(!('error' in journey));
    assert.ok(journey.nodes.length > 10);
    assert.equal(journey.weddingDate, '2027-06-12');
  });

  test('milestones and tasks update the journey', () => {
    const { weddingId } = demoGenerate({
      weddingDate: '2027-06-12',
      city: 'Austin',
      guestCount: 100,
      style: 'large',
    });
    demoForceReady();

    const journey = demoJourney(weddingId, '2026-03-01');
    assert.ok(!('error' in journey));
    const currentId = journey.currentMilestoneId!;
    const updated = demoUpdateMilestone(weddingId, currentId, { status: 'done' }, '2026-03-01');
    assert.ok(!('error' in updated));
    assert.notEqual(updated.journey.currentMilestoneId, currentId);

    const withTask = demoAddTask(weddingId, currentId, 'Call the florist', '2026-03-01');
    assert.ok(!('error' in withTask));
    const node = withTask.journey.nodes.find((n) => n.id === currentId)!;
    assert.ok(node.tasks.some((t) => t.title === 'Call the florist'));
  });

  test('partner invite and DEMOJOIN', () => {
    demoGenerate({
      weddingDate: '2027-09-01',
      city: 'Chicago',
      guestCount: 60,
      style: 'intimate',
    });
    demoForceReady();
    const invite = demoCreateInvite(1);
    assert.ok(!('error' in invite));
    assert.equal(invite.code, 'SAMPLAN1');

    const switched = demoSwitchPartnerView();
    assert.ok('ok' in switched);
    assert.equal(switched.identity, 'alex');
    const members = demoMembers(1);
    assert.ok(!('error' in members));
    assert.equal(members.members.length, 2);

    resetDemoState();
    const joined = demoAcceptInvite(DEMO_JOIN_CODE);
    assert.ok(!('error' in joined));
    assert.equal(demoCurrentTimeline().status, 'ready');
  });

  test('undecided date is preserved on generate', () => {
    const created = demoGenerate({
      weddingDate: null,
      city: 'Denver',
      guestCount: 40,
      style: 'intimate',
    });
    demoForceReady();
    const current = demoCurrentTimeline();
    assert.equal(current.wedding?.weddingDate, null);
    const journey = demoJourney(created.weddingId, '2026-03-01');
    assert.ok(!('error' in journey));
    assert.equal(journey.weddingDate, null);
    assert.equal(journey.daysToGo, null);
  });

  test('partner leaving keeps the owner plan', () => {
    demoGenerate({
      weddingDate: '2027-06-12',
      city: 'Portland',
      guestCount: 70,
      style: 'standard',
    });
    demoForceReady();
    demoCreateInvite(1);
    const switched = demoSwitchPartnerView();
    assert.ok('ok' in switched);

    const journey = demoJourney(1, '2026-03-01');
    assert.ok(!('error' in journey));
    const currentId = journey.currentMilestoneId!;
    demoUpdateMilestone(1, currentId, { status: 'done' }, '2026-03-01');

    const left = demoRemoveMember(1, 2);
    assert.ok(!('error' in left));
    assert.equal(demoCurrentTimeline().status, 'none');

    setDemoIdentity('sam');
    const ownerView = demoCurrentTimeline();
    assert.equal(ownerView.status, 'ready');
    const ownerJourney = demoJourney(1, '2026-03-01');
    assert.ok(!('error' in ownerJourney));
    assert.equal(ownerJourney.nodes.find((n) => n.id === currentId)?.status, 'done');

    setDemoIdentity('alex');
    const rejoined = demoAcceptInvite(DEMO_JOIN_CODE);
    assert.ok(!('error' in rejoined));
    assert.equal(demoCurrentTimeline().status, 'ready');
    const rejoinedJourney = demoJourney(1, '2026-03-01');
    assert.ok(!('error' in rejoinedJourney));
    assert.equal(rejoinedJourney.nodes.find((n) => n.id === currentId)?.status, 'done');
  });

  test('date change updates the wedding', () => {
    demoGenerate({
      weddingDate: '2027-06-12',
      city: 'Seattle',
      guestCount: 90,
      style: 'standard',
    });
    demoForceReady();
    const patched = demoPatchWedding(1, '2027-08-20');
    assert.ok(!('error' in patched));
    assert.equal(patched.wedding.weddingDate, '2027-08-20');
  });

  test('birthday and baby shower seed their own milestones', () => {
    const birthday = demoGenerate({
      weddingDate: '2027-04-01',
      city: 'Austin',
      guestCount: 30,
      style: 'party',
      eventType: 'birthday',
      honoree: 'Maya',
    });
    demoForceReady();
    const birthdayCurrent = demoCurrentTimeline();
    assert.equal(birthdayCurrent.wedding?.eventType, 'birthday');
    assert.equal(birthdayCurrent.wedding?.honoree, 'Maya');
    const birthdayJourney = demoJourney(birthday.weddingId, '2026-03-01');
    assert.ok(!('error' in birthdayJourney));
    assert.ok(birthdayJourney.nodes.some((n) => n.title === 'Send invitations'));
    assert.ok(!birthdayJourney.nodes.some((n) => n.title === 'Get your marriage license'));

    resetDemoState();
    const shower = demoGenerate({
      weddingDate: '2027-05-15',
      city: 'Denver',
      guestCount: 25,
      style: 'brunch',
      eventType: 'baby_shower',
      honoree: 'Jordan',
    });
    demoForceReady();
    const showerJourney = demoJourney(shower.weddingId, '2026-03-01');
    assert.ok(!('error' in showerJourney));
    assert.ok(showerJourney.nodes.some((n) => n.title === 'Set up the baby registry'));
    assert.ok(!showerJourney.nodes.some((n) => n.title === 'Book your officiant'));
  });

  test('failed AI plan still exposes the wedding for the journey map, and retry recovers', () => {
    const created = demoGenerate({
      weddingDate: '2027-06-12',
      city: 'Boston',
      guestCount: 75,
      style: 'standard',
    });
    demoForceReady();
    demoForceFail('provider timeout');

    const current = demoCurrentTimeline();
    assert.equal(current.status, 'failed');
    assert.ok(current.wedding);
    assert.equal(current.wedding?.city, 'Boston');
    assert.equal(current.retriesRemaining, DEMO_MAX_TIMELINE_RETRIES);
    assert.equal(current.error, 'provider timeout');

    // Journey map is template-seeded and does not depend on AI readiness.
    const journey = demoJourney(created.weddingId, '2026-03-01');
    assert.ok(!('error' in journey));
    assert.ok(journey.nodes.length > 10);

    const byId = demoTimelineById(created.weddingId);
    assert.ok(byId);
    assert.equal(byId?.status, 'failed');
    assert.ok(byId?.wedding);

    const retried = demoRetryTimeline(created.weddingId);
    assert.ok(!('error' in retried));
    assert.equal(retried.status, 'generating');
    assert.equal(demoCurrentTimeline().status, 'generating');

    demoForceReady();
    assert.equal(demoCurrentTimeline().status, 'ready');
    assert.ok(demoCurrentTimeline().timeline);
  });
});
