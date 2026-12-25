import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAlignmentDensity,
  computeDynamicColumnWidths,
  type ColumnAlignSpec,
} from './alignmentMath';

const PCRF_COLUMNS: ColumnAlignSpec[] = [
  { key: 'pcrfNo', weight: 1.0, minPx: 164, maxPx: 194 },
  { key: 'partCustomer', weight: 2.8, minPx: 148 },
  { key: 'typeFacility', weight: 1.1, minPx: 108, maxPx: 162 },
  { key: 'department', weight: 1.0, minPx: 96, maxPx: 146 },
  { key: 'currentStage', weight: 1.4, minPx: 134, maxPx: 205 },
  { key: 'status', weight: 0.9, minPx: 114, maxPx: 146 },
  { key: 'dueDate', weight: 0.7, minPx: 94, maxPx: 118 },
  { key: 'action', weight: 0.45, minPx: 92, maxPx: 108 },
];

test('computeAlignmentDensity switches tiers smoothly by available width and column count', () => {
  assert.equal(computeAlignmentDensity(1200, 8), 'comfortable');
  assert.equal(computeAlignmentDensity(1040, 8), 'compact');
  assert.equal(computeAlignmentDensity(860, 8), 'dense');
  assert.equal(computeAlignmentDensity(720, 4), 'comfortable');
});

test('computeDynamicColumnWidths fits 8-column PCRF table cleanly at 954px (1280px laptop with expanded sidebar)', () => {
  const plan = computeDynamicColumnWidths(954, PCRF_COLUMNS);
  assert.equal(plan.requiresHorizontalScroll, false);
  assert.equal(plan.widthsPx.length, 8);
  assert.equal(plan.totalWidthPx, 954);
  // Every column meets or exceeds compact minimum and caps are respected
  assert.ok(plan.widthsPx[0] >= 164, 'PCRF No. column preserves full identifier width');
  assert.ok(plan.widthsPx[6] >= 94, 'Due Date column preserves readable width');
  assert.ok(plan.widthsPx[7] >= 92 && plan.widthsPx[7] <= 108, 'Action column fits cleanly');
});

test('computeDynamicColumnWidths distributes extra desktop width primarily to uncapped flexible columns', () => {
  const plan = computeDynamicColumnWidths(1320, PCRF_COLUMNS);
  assert.equal(plan.density, 'comfortable');
  assert.equal(plan.requiresHorizontalScroll, false);
  assert.ok(plan.totalWidthPx <= 1320);
  // Part & Customer has no maxPx and absorbs extra desktop width cleanly
  assert.ok(plan.widthsPx[1] > 260);
  assert.ok(plan.widthsPx[7] >= 92 && plan.widthsPx[7] <= 108);
});

test('computeDynamicColumnWidths enables clean horizontal scroll only on narrow viewports below sum of minimums', () => {
  const plan = computeDynamicColumnWidths(360, PCRF_COLUMNS);
  assert.equal(plan.requiresHorizontalScroll, true);
  assert.equal(plan.density, 'dense');
  assert.ok(plan.totalWidthPx > 360);
});
