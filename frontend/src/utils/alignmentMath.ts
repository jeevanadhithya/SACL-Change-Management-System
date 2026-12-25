export type AlignmentDensity = 'comfortable' | 'compact' | 'dense';

export interface ColumnAlignSpec {
  key: string;
  weight: number;
  minPx: number;
  maxPx?: number;
}

export interface DynamicAlignmentPlan {
  widthsPx: number[];
  totalWidthPx: number;
  requiresHorizontalScroll: boolean;
  density: AlignmentDensity;
}

/**
 * Determines table cell density purely from container width and column count so
 * dense multi-column engineering tables stay crisp and never clip on laptop viewports.
 */
export function computeAlignmentDensity(
  availableWidthPx: number,
  columnCount: number,
): AlignmentDensity {
  if (availableWidthPx <= 0 || columnCount <= 0) {
    return 'comfortable';
  }

  const avgColWidth = availableWidthPx / columnCount;

  if ((columnCount >= 6 && availableWidthPx < 880) || avgColWidth < 118) {
    return 'dense';
  }

  if ((columnCount >= 6 && availableWidthPx < 1120) || avgColWidth < 146) {
    return 'compact';
  }

  return 'comfortable';
}

/**
 * Distributes available horizontal width across table columns using min/max bounds
 * and proportional weights so every column fits without right-edge clipping when
 * container width >= sum(minPx), and gracefully enables clean scrolling below min width.
 */
export function computeDynamicColumnWidths(
  availableWidthPx: number,
  columns: ColumnAlignSpec[],
): DynamicAlignmentPlan {
  if (columns.length === 0) {
    return {
      widthsPx: [],
      totalWidthPx: 0,
      requiresHorizontalScroll: false,
      density: 'comfortable',
    };
  }

  const safeAvailable = Math.max(0, Math.floor(availableWidthPx));
  const density = computeAlignmentDensity(safeAvailable, columns.length);

  // In dense desktop/tablet mode (<880px), allow columns a gentle 6% tighter floor
  // to keep multi-column tables readable without premature horizontal scrolling.
  const floorFactor = density === 'dense' ? 0.94 : 1;
  const effectiveMins = columns.map((col) => {
    const base = Math.max(48, Math.round(col.minPx * floorFactor));
    // Keep columns with maxPx never wider than their maxPx cap
    if (col.maxPx !== undefined) {
      return Math.min(base, col.maxPx);
    }
    return base;
  });

  const totalMinPx = effectiveMins.reduce((sum, w) => sum + w, 0);

  if (safeAvailable < totalMinPx) {
    return {
      widthsPx: effectiveMins,
      totalWidthPx: totalMinPx,
      requiresHorizontalScroll: true,
      density,
    };
  }

  const widths = [...effectiveMins];
  let remaining = safeAvailable - totalMinPx;
  const locked = columns.map((col, i) => col.maxPx !== undefined && widths[i] >= col.maxPx);

  // Iteratively distribute surplus space respecting maxPx caps
  for (let pass = 0; pass < columns.length && remaining > 0; pass++) {
    let totalWeight = 0;
    for (let i = 0; i < columns.length; i++) {
      if (!locked[i]) {
        totalWeight += Math.max(0.1, columns[i].weight);
      }
    }
    if (totalWeight <= 0) break;

    let distributedThisPass = 0;
    let newlyLocked = false;

    for (let i = 0; i < columns.length; i++) {
      if (locked[i]) continue;
      const share = Math.floor((remaining * Math.max(0.1, columns[i].weight)) / totalWeight);
      const maxCap = columns[i].maxPx ?? Number.POSITIVE_INFINITY;
      const headroom = Math.max(0, maxCap - widths[i]);
      const add = Math.min(share, headroom);
      widths[i] += add;
      distributedThisPass += add;
      if (widths[i] >= maxCap) {
        locked[i] = true;
        newlyLocked = true;
      }
    }

    remaining -= distributedThisPass;
    if (distributedThisPass === 0 && !newlyLocked) {
      break;
    }
  }

  // Assign any sub-pixel rounding remainder cleanly to the widest unlocked column
  if (remaining > 0) {
    let bestIdx = -1;
    let bestWeight = -1;
    for (let i = 0; i < columns.length; i++) {
      const maxCap = columns[i].maxPx ?? Number.POSITIVE_INFINITY;
      if (!locked[i] && widths[i] < maxCap && columns[i].weight > bestWeight) {
        bestWeight = columns[i].weight;
        bestIdx = i;
      }
    }
    if (bestIdx !== -1) {
      const maxCap = columns[bestIdx].maxPx ?? Number.POSITIVE_INFINITY;
      const add = Math.min(remaining, maxCap - widths[bestIdx]);
      widths[bestIdx] += add;
      remaining -= add;
    }
  }

  const totalWidthPx = widths.reduce((sum, w) => sum + w, 0);

  return {
    widthsPx: widths,
    totalWidthPx,
    requiresHorizontalScroll: totalWidthPx > safeAvailable,
    density,
  };
}
