import assert from 'node:assert/strict';
import test from 'node:test';
import { buildInitialFourBoxCurriculum } from '../../curriculum/initial-four-boxes.mjs';
import { selectControlledQuestions } from './index.mjs';

function buildBoxPool(boxCode) {
  const { combinations } = buildInitialFourBoxCurriculum();
  const pool = [];
  for (const combo of combinations) {
    if (combo.boxCode !== boxCode) continue;
    for (const ex of combo.exercises) {
      pool.push({
        id: ex.code,
        prompt: ex.prompt,
        label: ex.label,
        level: combo.level,
        minLevel: ex.metadata.minLevel,
        tier: ex.metadata.tier,
        published: true,
        metadata: ex.metadata,
      });
    }
  }
  return pool;
}

test('Level 1 selects 100% Level 1 items and handles NEED 2-pattern pool without hanging', () => {
  const needPool = buildBoxPool('need');
  const selected = selectControlledQuestions(needPool, { level: 1, count: 6, random: () => 0.25 });
  assert.equal(selected.length, 6);
  assert.ok(selected.every((q) => q.level === 1));
  for (let i = 1; i < selected.length; i += 1) {
    assert.notEqual(selected[i].id, selected[i - 1].id);
  }
});

test('Level 2 enforces ~75% Level 2 and ~25% Level 1 cumulative quotas and avoids consecutive subjects', () => {
  const willPool = buildBoxPool('will');
  const selected = selectControlledQuestions(willPool, { level: 2, count: 20, random: () => 0.1 });
  assert.equal(selected.length, 20);
  assert.ok(selected.every((q) => q.level <= 2));

  const l2Count = selected.filter((q) => q.level === 2).length;
  const l1Count = selected.filter((q) => q.level === 1).length;
  assert.equal(l2Count, 15);
  assert.equal(l1Count, 5);

  for (let i = 1; i < selected.length; i += 1) {
    assert.notEqual(selected[i].prompt, selected[i - 1].prompt);
    assert.notEqual(selected[i].metadata.subject, selected[i - 1].metadata.subject);
  }
});

test('Level 3 enforces ~65% L3, ~20% L2, ~15% L1 quotas and avoids consecutive subjects/verbs', () => {
  const canPool = buildBoxPool('can');
  const selected = selectControlledQuestions(canPool, { level: 3, count: 20, random: () => 0.3 });
  assert.equal(selected.length, 20);

  const l3Count = selected.filter((q) => q.level === 3).length;
  const l2Count = selected.filter((q) => q.level === 2).length;
  const l1Count = selected.filter((q) => q.level === 1).length;
  assert.equal(l3Count, 13);
  assert.equal(l2Count, 4);
  assert.equal(l1Count, 3);

  for (let i = 1; i < selected.length; i += 1) {
    assert.notEqual(selected[i].metadata.subject, selected[i - 1].metadata.subject);
    assert.notEqual(selected[i].metadata.verb, selected[i - 1].metadata.verb);
  }
});

test('never leaks unpublished items or items above current level', () => {
  const pool = [
    { id: 'pub-l1', prompt: 'p1', level: 1, published: true, metadata: { box: 'will', sentenceType: 'a' } },
    { id: 'draft-l1', prompt: 'p2', level: 1, published: false, metadata: { box: 'will', sentenceType: 'b' } },
    { id: 'pub-l3', prompt: 'p3', level: 3, published: true, metadata: { box: 'will', sentenceType: 'c' } },
  ];
  const selected = selectControlledQuestions(pool, { level: 1, count: 4 });
  assert.equal(selected.length, 4);
  assert.ok(selected.every((q) => q.id === 'pub-l1'));
});

function buildAllBoxesPool() {
  const { combinations } = buildInitialFourBoxCurriculum();
  const pool = [];
  for (const combo of combinations) {
    for (const ex of combo.exercises) {
      pool.push({
        id: ex.code,
        prompt: ex.prompt,
        label: ex.label,
        level: combo.level,
        minLevel: ex.metadata.minLevel,
        tier: ex.metadata.tier,
        published: true,
        metadata: ex.metadata,
      });
    }
  }
  return pool;
}

test('Level 4 mixes all 4 boxes strictly with HE + COME and avoids consecutive boxes', () => {
  const allPool = buildAllBoxesPool();
  const selected = selectControlledQuestions(allPool, { level: 4, count: 16, random: () => 0.2 });
  assert.equal(selected.length, 16);
  const boxesSeen = new Set();
  for (let i = 0; i < selected.length; i += 1) {
    assert.equal(selected[i].metadata.subject, 'he');
    assert.equal(selected[i].metadata.verb, 'come');
    boxesSeen.add(selected[i].metadata.box);
    if (i > 0) {
      assert.notEqual(selected[i].metadata.box, selected[i - 1].metadata.box);
    }
  }
  assert.deepEqual([...boxesSeen].sort(), ['can', 'need', 'should', 'will']);
});

test('Level 5 mixes all 4 boxes and subjects strictly with COME', () => {
  const allPool = buildAllBoxesPool();
  const selected = selectControlledQuestions(allPool, { level: 5, count: 16, random: () => 0.4 });
  assert.equal(selected.length, 16);
  for (let i = 0; i < selected.length; i += 1) {
    assert.equal(selected[i].metadata.verb, 'come');
    if (i > 0) {
      assert.notEqual(selected[i].metadata.box, selected[i - 1].metadata.box);
      assert.notEqual(selected[i].metadata.subject, selected[i - 1].metadata.subject);
    }
  }
});

test('Level 6 mixes boxes, subjects, and verbs without consecutive box/subject/verb repeats', () => {
  const allPool = buildAllBoxesPool();
  const selected = selectControlledQuestions(allPool, { level: 6, count: 18, random: () => 0.35 });
  assert.equal(selected.length, 18);
  const verbsSeen = new Set();
  for (let i = 0; i < selected.length; i += 1) {
    verbsSeen.add(selected[i].metadata.verb);
    if (i > 0) {
      assert.notEqual(selected[i].metadata.box, selected[i - 1].metadata.box);
      assert.notEqual(selected[i].metadata.subject, selected[i - 1].metadata.subject);
      assert.notEqual(selected[i].metadata.verb, selected[i - 1].metadata.verb);
    }
  }
  assert.ok(verbsSeen.size >= 5);
});
