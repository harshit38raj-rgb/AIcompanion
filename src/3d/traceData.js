export const ARRAY_VALUES = Object.freeze([3, 8, 12, 17, 23, 31, 38, 42, 56]);
export const TARGET_VALUE = 31;
export const MIDS_SEQUENCE = Object.freeze([4, 6, 5]);
export const FOUND_INDEX = 5;
export const INSPECTED_COUNT = 3;
export const FINAL_SUMMARY =
  "Found at index 5; 3 middle elements inspected (mids 4, 6, 5).";

export const TRACE_STEPS = Object.freeze([
  Object.freeze({
    step: 0,
    low: 0,
    high: 8,
    mid: null,
    midValue: null,
    discardedIndices: Object.freeze([]),
    foundIndex: null,
    caption: "Initial search range: low = 0, high = 8.",
    summaryLine: null
  }),
  Object.freeze({
    step: 1,
    low: 5,
    high: 8,
    mid: 4,
    midValue: 23,
    discardedIndices: Object.freeze([0, 1, 2, 3, 4]),
    foundIndex: null,
    caption: "mid = floor((0+8)/2) = 4 -> 23 < 31",
    summaryLine: null
  }),
  Object.freeze({
    step: 2,
    low: 5,
    high: 5,
    mid: 6,
    midValue: 38,
    discardedIndices: Object.freeze([0, 1, 2, 3, 4, 7, 8]),
    foundIndex: null,
    caption: "38 > 31",
    summaryLine: null
  }),
  Object.freeze({
    step: 3,
    low: 5,
    high: 5,
    mid: 5,
    midValue: 31,
    discardedIndices: Object.freeze([0, 1, 2, 3, 4, 6, 7, 8]),
    foundIndex: 5,
    caption: "Found at index 5",
    summaryLine: "3 middle elements inspected"
  })
]);

/**
 * Returns the exact reference trace for the default problem (target 31),
 * or computes an equivalent step-by-step binary-search trace if another
 * exercise target is selected.
 */
export function getTraceForProblem(
  array = ARRAY_VALUES,
  target = TARGET_VALUE
) {
  const sameArray =
    Array.isArray(array) &&
    array.length === ARRAY_VALUES.length &&
    array.every((val, idx) => val === ARRAY_VALUES[idx]);

  if (sameArray && target === TARGET_VALUE) {
    return TRACE_STEPS;
  }

  const n = Array.isArray(array) ? array.length : 0;
  if (n === 0) return [];

  const steps = [
    Object.freeze({
      step: 0,
      low: 0,
      high: n - 1,
      mid: null,
      midValue: null,
      discardedIndices: Object.freeze([]),
      foundIndex: null,
      caption: `Initial search range: low = 0, high = ${n - 1}.`,
      summaryLine: null
    })
  ];

  let low = 0;
  let high = n - 1;
  let inspected = 0;
  const discarded = new Set();

  while (low <= high) {
    const stepLow = low;
    const stepHigh = high;
    const mid = Math.floor((low + high) / 2);
    const midValue = array[mid];
    inspected += 1;

    if (midValue === target) {
      for (let i = 0; i < n; i += 1) {
        if (i !== mid) discarded.add(i);
      }
      steps.push(
        Object.freeze({
          step: steps.length,
          low: stepLow,
          high: stepHigh,
          mid,
          midValue,
          discardedIndices: Object.freeze(
            Array.from(discarded).sort((a, b) => a - b)
          ),
          foundIndex: mid,
          caption: `Found at index ${mid}`,
          summaryLine: `${inspected} middle element${inspected === 1 ? "" : "s"} inspected`
        })
      );
      return Object.freeze(steps);
    }

    if (midValue < target) {
      for (let i = stepLow; i <= mid; i += 1) {
        discarded.add(i);
      }
      low = mid + 1;
      steps.push(
        Object.freeze({
          step: steps.length,
          low,
          high: stepHigh,
          mid,
          midValue,
          discardedIndices: Object.freeze(
            Array.from(discarded).sort((a, b) => a - b)
          ),
          foundIndex: null,
          caption:
            steps.length === 1
              ? `mid = floor((${stepLow}+${stepHigh})/2) = ${mid} -> ${midValue} < ${target}`
              : `${midValue} < ${target}`,
          summaryLine:
            low > high
              ? `Target absent (low=${low} > high=${stepHigh}); ${inspected} middle elements inspected`
              : null
        })
      );
    } else {
      for (let i = mid + 1; i <= stepHigh; i += 1) {
        discarded.add(i);
      }
      high = mid - 1;
      const exhausted = low > high;
      if (exhausted) {
        discarded.add(mid);
      }
      steps.push(
        Object.freeze({
          step: steps.length,
          low: stepLow,
          high,
          mid,
          midValue,
          discardedIndices: Object.freeze(
            Array.from(discarded).sort((a, b) => a - b)
          ),
          foundIndex: null,
          caption: exhausted
            ? `${midValue} > ${target} -> low > high (not found)`
            : `${midValue} > ${target}`,
          summaryLine: exhausted
            ? `${inspected} middle elements inspected; target not found`
            : null
        })
      );
    }
  }

  return Object.freeze(steps);
}
