import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { DEMO_EVENT_TYPE_LIST, DEMO_EVENT_TYPES, getDemoEventType } from './eventTypes.ts';
import { eventCopyFor } from './eventCopy.ts';

describe('demo event types', () => {
  test('exports wedding plus two other event types with shared field shapes', () => {
    assert.deepEqual(DEMO_EVENT_TYPE_LIST, ['wedding', 'birthday', 'baby_shower']);
    for (const id of DEMO_EVENT_TYPE_LIST) {
      const cfg = DEMO_EVENT_TYPES[id];
      assert.ok(cfg.milestones.length >= 8, `${id} should have a full milestone set`);
      assert.ok(cfg.sampleTimeline.length >= 2);
      assert.ok(cfg.onboarding.styleOptions.length >= 2);
      assert.equal(typeof cfg.copy.dateLabel, 'string');
      assert.equal(typeof cfg.copy.collaborator, 'string');
    }
  });

  test('non-wedding copy avoids partner/wedding wording where it would be wrong', () => {
    const birthday = eventCopyFor('birthday');
    assert.match(birthday.inviteCta.toLowerCase(), /co-host/);
    assert.doesNotMatch(birthday.mapFinish.toLowerCase(), /wedding/);
    assert.doesNotMatch(birthday.countdownPast.toLowerCase(), /married/);

    const shower = getDemoEventType('baby_shower');
    assert.match(shower.copy.mapFinish.toLowerCase(), /shower/);
    assert.doesNotMatch(shower.copy.shareInvite('ABCD1234').toLowerCase(), /wedding/);
  });
});
