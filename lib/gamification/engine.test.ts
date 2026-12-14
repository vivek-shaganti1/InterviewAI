// Pure-function tests for the participation-only gamification rules.
// Run: npx tsx --test lib/gamification/engine.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  activeDays,
  computeStreaks,
  computeXP,
  firstDayStreakReached,
  levelForXP,
  xpForLevel,
  XP_RULES,
} from './engine';
import { ACHIEVEMENT_CATALOG, deriveAchievements } from './badges';
import { baseUsername, isValidUsername, usernameCandidates } from '../network/username';

const d = (iso: string) => new Date(iso);
const NOW = d('2026-12-15T12:00:00Z');

test('activeDays dedupes by UTC day and sorts', () => {
  assert.deepEqual(
    activeDays([d('2026-12-02T23:59:00Z'), d('2026-12-01T10:00:00Z'), d('2026-12-02T00:01:00Z'), new Date('nope')]),
    ['2026-12-01', '2026-12-02'],
  );
});

test('no activity means zero streaks', () => {
  assert.deepEqual(computeStreaks([], NOW), { currentStreak: 0, longestStreak: 0, lastActiveDay: null });
});

test('current streak counts a run ending today', () => {
  const s = computeStreaks([d('2026-12-13T09:00Z'), d('2026-12-14T09:00Z'), d('2026-12-15T09:00Z')], NOW);
  assert.equal(s.currentStreak, 3);
  assert.equal(s.longestStreak, 3);
  assert.equal(s.lastActiveDay, '2026-12-15');
});

test('current streak survives until the end of the next day', () => {
  const s = computeStreaks([d('2026-12-13T09:00Z'), d('2026-12-14T09:00Z')], NOW);
  assert.equal(s.currentStreak, 2);
});

test('current streak resets after a missed day, longest is kept', () => {
  const dates = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-10', '2026-12-11'].map(x => d(`${x}T08:00Z`));
  assert.deepEqual(computeStreaks(dates, NOW), { currentStreak: 0, longestStreak: 4, lastActiveDay: '2026-12-11' });
});

test('multiple interviews on one day count as one streak day', () => {
  const s = computeStreaks([d('2026-12-15T01:00Z'), d('2026-12-15T05:00Z'), d('2026-12-15T22:00Z')], NOW);
  assert.equal(s.currentStreak, 1);
  assert.equal(s.longestStreak, 1);
});

test('streaks cross month and year boundaries', () => {
  const s = computeStreaks([d('2025-12-31T10:00Z'), d('2026-01-01T10:00Z'), d('2026-01-02T10:00Z')], d('2026-01-02T20:00Z'));
  assert.equal(s.currentStreak, 3);
});

test('firstDayStreakReached dates the milestone', () => {
  const dates = ['2026-12-01', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'].map(x => d(`${x}T08:00Z`));
  assert.equal(firstDayStreakReached(dates, 3), '2026-12-05');
  assert.equal(firstDayStreakReached(dates, 5), null);
});

test('XP: zero activity is zero XP', () => {
  assert.deepEqual(computeXP([]), { completion: 0, activeDays: 0, streakBonus: 0, total: 0 });
});

test('XP: completions, active days and one-time streak bonuses', () => {
  // 4 interviews on 3 consecutive days -> 3-day milestone bonus.
  const dates = [d('2026-12-01T08:00Z'), d('2026-12-01T15:00Z'), d('2026-12-02T08:00Z'), d('2026-12-03T08:00Z')];
  const xp = computeXP(dates);
  assert.equal(xp.completion, 4 * XP_RULES.perCompletedInterview);
  assert.equal(xp.activeDays, 3 * XP_RULES.perActiveDay);
  assert.equal(xp.streakBonus, 50);
  assert.equal(xp.total, 400 + 75 + 50);
});

test('XP: 7-day streak earns the 3- and 7-day bonuses once', () => {
  const dates = Array.from({ length: 7 }, (_, i) => d(`2026-11-${String(i + 1).padStart(2, '0')}T08:00Z`));
  assert.equal(computeXP(dates).streakBonus, 50 + 150);
  assert.equal(computeXP([...dates, ...dates]).streakBonus, 50 + 150); // duplicates don't double-count bonuses
});

test('XP is order-independent and deterministic', () => {
  const a = [d('2026-12-03T08:00Z'), d('2026-12-01T08:00Z'), d('2026-12-02T08:00Z')];
  assert.deepEqual(computeXP(a), computeXP([...a].reverse()));
});

test('levels', () => {
  assert.equal(xpForLevel(1), 0);
  assert.equal(xpForLevel(2), 100);
  assert.equal(xpForLevel(3), 400);
  assert.deepEqual(levelForXP(0), { level: 1, current: 0, needed: 100, percent: 0 });
  assert.equal(levelForXP(99).level, 1);
  assert.equal(levelForXP(100).level, 2);
  assert.deepEqual(levelForXP(250), { level: 2, current: 150, needed: 300, percent: 50 });
  assert.equal(levelForXP(-5).level, 1);
});

test('achievements are derived from events and dated by them', () => {
  assert.deepEqual(deriveAchievements([]), []);
  const dates = [d('2026-12-01T08:00Z'), d('2026-12-02T08:00Z'), d('2026-12-03T08:00Z')];
  const got = deriveAchievements(dates);
  const byType = Object.fromEntries(got.map(a => [a.type, a.earnedOn]));
  assert.deepEqual(byType, { first_interview: '2026-12-01', interviews_3: '2026-12-03', streak_3: '2026-12-03' });
  // Idempotent: same input, same output.
  assert.deepEqual(deriveAchievements(dates), got);
});

test('achievement catalog takes no score-based inputs', () => {
  for (const a of ACHIEVEMENT_CATALOG) {
    assert.equal(a.earnedOn.length, 1, `${a.type} must depend only on completion dates`);
    assert.doesNotMatch(`${a.label} ${a.description}`, /score|authentic|flag|hire|decision|percent/i);
  }
});

test('usernames are lowercase, safe and fall back to email', () => {
  assert.equal(baseUsername('José Álvarez', 'x@y.com'), 'jose-alvarez');
  assert.equal(baseUsername('', 'Jane.Doe+tag@example.com'), 'jane-doe-tag');
  assert.equal(baseUsername(null, 'ab@x.com'), 'ab-member');
  assert.equal(baseUsername('李', '!!@x.com'), 'member');
  assert.ok(isValidUsername(baseUsername('李', '!!@x.com')));
  for (const u of usernameCandidates(baseUsername('A Very Long Name That Goes On And On', null))) {
    assert.ok(isValidUsername(u), u);
  }
  assert.equal(isValidUsername('Upper'), false);
  assert.equal(isValidUsername('-bad'), false);
  assert.equal(isValidUsername('ok_name-1'), true);
});
