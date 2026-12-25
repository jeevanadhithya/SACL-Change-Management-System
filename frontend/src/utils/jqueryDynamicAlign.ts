import { useEffect, type RefObject } from 'react';
import $ from 'jquery';
import {
  computeDynamicColumnWidths,
  type ColumnAlignSpec,
} from './alignmentMath';

export type { ColumnAlignSpec };

let instanceCounter = 0;

/**
 * Infers balanced column specs from an existing <table> header row when explicit specs are omitted.
 */
function inferColumnsFromTable($table: JQuery<HTMLTableElement>): ColumnAlignSpec[] {
  const $headers = $table.find('thead tr').first().children('th');
  const count = $headers.length;
  if (count === 0) return [];

  const specs: ColumnAlignSpec[] = [];
  $headers.each((index, th) => {
    const $th = $(th);
    const label = $th.text().trim().toLowerCase();
    const isLast = index === count - 1;

    if (label.includes('action') || label.includes('password') || (isLast && label.length <= 12)) {
      specs.push({ key: `col-${index}`, weight: 0.45, minPx: 78, maxPx: 148 });
    } else if (label.includes('due') || label.includes('date') || label === 'rev' || label === 'revision') {
      specs.push({ key: `col-${index}`, weight: 0.65, minPx: 92, maxPx: 150 });
    } else if (label.includes('pcrf') || label.includes('code') || label.includes('id')) {
      specs.push({ key: `col-${index}`, weight: 1.0, minPx: 126, maxPx: 190 });
    } else if (label.includes('status') || label.includes('state') || label.includes('priority')) {
      specs.push({ key: `col-${index}`, weight: 0.85, minPx: 102, maxPx: 165 });
    } else if (
      label.includes('part') ||
      label.includes('company') ||
      label.includes('notification') ||
      label.includes('details') ||
      label.includes('task') ||
      label.includes('component')
    ) {
      specs.push({ key: `col-${index}`, weight: 2.5, minPx: 155 });
    } else {
      specs.push({ key: `col-${index}`, weight: 1.15, minPx: 104, maxPx: 210 });
    }
  });

  return specs;
}

/**
 * Applies jQuery-driven dynamic column sizing, colgroup synchronization, density
 * classes, and vertical/horizontal cell alignment to any table inside a wrapper.
 */
export function alignTableWithJQuery(
  wrapperEl: HTMLElement,
  explicitColumns?: ColumnAlignSpec[],
): void {
  const $wrapper = $(wrapperEl);
  const $table = $wrapper.children('table').first() as JQuery<HTMLTableElement>;
  if ($table.length === 0) return;

  const availableWidth = Math.floor($wrapper.innerWidth() || wrapperEl.clientWidth || 0);
  if (availableWidth <= 0) return;

  const columns =
    explicitColumns && explicitColumns.length > 0
      ? explicitColumns
      : inferColumnsFromTable($table);
  if (columns.length === 0) return;

  const plan = computeDynamicColumnWidths(availableWidth, columns);

  $table
    .addClass('jq-align-table')
    .attr('data-jq-density', plan.density)
    .css({
      'table-layout': 'fixed',
      width: plan.requiresHorizontalScroll ? `${plan.totalWidthPx}px` : '100%',
      'min-width': plan.requiresHorizontalScroll ? `${plan.totalWidthPx}px` : '100%',
    });

  // Sync <colgroup> via jQuery so column proportions stay exact across data updates and resizes
  let $colgroup: JQuery<HTMLElement> = $table.children('colgroup');
  if ($colgroup.length === 0 || $colgroup.children('col').length !== plan.widthsPx.length) {
    $colgroup.remove();
    $colgroup = $(document.createElement('colgroup')).prependTo($table);
    for (let i = 0; i < plan.widthsPx.length; i++) {
      $(document.createElement('col')).appendTo($colgroup);
    }
  }

  const $cols = $colgroup.children('col');
  const totalDenominator = plan.totalWidthPx > 0 ? plan.totalWidthPx : availableWidth;
  plan.widthsPx.forEach((px, idx) => {
    const colStyleWidth = plan.requiresHorizontalScroll
      ? `${px}px`
      : `${((px / totalDenominator) * 100).toFixed(3)}%`;
    $cols.eq(idx).css('width', colStyleWidth);
  });

  // Normalize cell alignment & box-sizing cleanly across headers and rows
  const $headerCells = $table.find('thead th');
  $headerCells.each((idx, cell) => {
    const $cell = $(cell);
    $cell.css({
      'vertical-align': 'middle',
      'min-width': '0px',
    });
    if (idx === columns.length - 1 && $cell.hasClass('text-right')) {
      $cell.css('text-align', 'right');
    }
  });

  // Only reveal subtle horizontal scrollbar if screen is genuinely narrower than min widths
  $wrapper.toggleClass('jq-scroll-active', plan.requiresHorizontalScroll);
  if (plan.requiresHorizontalScroll) {
    $wrapper.removeClass('no-scrollbar');
  } else {
    $wrapper.addClass('no-scrollbar');
  }

  // Ensure body cells clip/wrap gracefully within their allocated column instead of overflowing right
  $table.find('tbody tr').each((_, row) => {
    const $cells = $(row).children('td');
    if ($cells.length === 1 && Number($cells.attr('colspan') || 0) > 1) {
      return;
    }
    $cells.each((__, td) => {
      $(td).css({
        'vertical-align': 'middle',
        'min-width': '0px',
      });
    });
  });
}

/**
 * React hook that binds jQuery window resize listeners + ResizeObserver onto a table
 * scroll container so tables dynamically realign whenever data, filters, sidebar state,
 * or viewport dimensions change.
 */
export function useJQueryDynamicAlignment(
  wrapperRef: RefObject<HTMLDivElement | null>,
  columns?: ColumnAlignSpec[],
  realignDeps: ReadonlyArray<unknown> = [],
): void {
  const colKey = columns
    ? columns.map((c) => `${c.key}:${c.minPx}:${c.maxPx ?? ''}:${c.weight}`).join('|')
    : 'auto';

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const ns = `jqAlign_${++instanceCounter}`;
    let rafId = 0;

    const runAlign = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        alignTableWithJQuery(el, columns);
      });
    };

    runAlign();

    // Re-align via jQuery on window resize
    $(window).on(`resize.${ns}`, runAlign);

    // Re-align when sidebar collapses/expands or parent card resizes
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(runAlign);
      observer.observe(el);
      if (el.parentElement) {
        observer.observe(el.parentElement);
      }
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      $(window).off(`resize.${ns}`);
      observer?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wrapperRef, colKey, ...realignDeps]);
}
