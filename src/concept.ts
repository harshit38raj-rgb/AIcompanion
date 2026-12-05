export interface ConceptCard {
  readonly id: string;
  readonly title: string;
  readonly summaryLabel: string;
  readonly array: readonly number[];
  readonly target: number;
  readonly notes: readonly string[];
  readonly referenceRows: readonly (readonly string[])[];
  readonly midsSequence: readonly number[];
  readonly foundIndex: number | null;
  readonly inspectedCount: number;
  readonly final: string;
  readonly hints: readonly string[];
  readonly openingPrompt: string;
  readonly nextPracticePrompt: string;
  readonly solutionText: string;
}

const SHARED_ARRAY = Object.freeze([3, 8, 12, 17, 23, 31, 38, 42, 56]);

const SHARED_NOTES = Object.freeze([
  "low=0, high=n-1",
  "mid=floor((low+high)/2)",
  "If arr[mid]==target, found",
  "If arr[mid]<target, low=mid+1",
  "If arr[mid]>target, high=mid-1",
  "Repeat while low<=high",
  "If low>high, target is absent",
  "Input must be sorted ascending",
  "Indices are 0-based",
  "Each step discards about half the range",
  "O(log n) time; O(1) space for iterative search",
  "Elements are distinct"
]);

function buildSolutionText(
  rows: readonly (readonly string[])[],
  finalLine: string
): string {
  const tableRows = rows.map((row) => `| ${row.join(" | ")} |`).join("\n");
  return (
    "Reference solution:\n" +
    "| Iter | Low | High | Mid | arr[mid] | Decision |\n" +
    `${tableRows}\n` +
    finalLine
  );
}

const TARGET_31_ROWS = Object.freeze([
  Object.freeze(["1", "0", "8", "4", "23", "31 is greater → low=5"]),
  Object.freeze(["2", "5", "8", "6", "38", "31 is smaller → high=5"]),
  Object.freeze(["3", "5", "5", "5", "31", "Target found"])
]);
const TARGET_31_FINAL =
  "Found at index 5; 3 middle elements inspected (mids 4, 6, 5).";

export const SOLUTION_TEXT = buildSolutionText(TARGET_31_ROWS, TARGET_31_FINAL);

export const CONCEPT: ConceptCard = Object.freeze({
  id: "target-31",
  title: "Target 31 · Standard Trace",
  summaryLabel: "3 steps · Found",
  array: SHARED_ARRAY,
  target: 31,
  notes: SHARED_NOTES,
  referenceRows: TARGET_31_ROWS,
  midsSequence: Object.freeze([4, 6, 5]),
  foundIndex: 5,
  inspectedCount: 3,
  final: TARGET_31_FINAL,
  hints: Object.freeze([
    "Start by computing the first middle index. What is arr[mid], and how does it compare with 31?",
    "Use that first comparison to narrow the range: which half can be discarded, and how should the relevant boundary change?"
  ]),
  openingPrompt:
    "What do you notice about the first middle position and its value?",
  nextPracticePrompt: "Try tracing a search where the target is absent.",
  solutionText: SOLUTION_TEXT
});

const TARGET_25_ROWS = Object.freeze([
  Object.freeze(["1", "0", "8", "4", "23", "25 is greater → low=5"]),
  Object.freeze(["2", "5", "8", "6", "38", "25 is smaller → high=5"]),
  Object.freeze(["3", "5", "5", "5", "31", "25 is smaller → high=4 (low > high)"])
]);
const TARGET_25_FINAL =
  "Not found (low=5 > high=4); 3 middle elements inspected (mids 4, 6, 5).";

const TARGET_3_ROWS = Object.freeze([
  Object.freeze(["1", "0", "8", "4", "23", "3 is smaller → high=3"]),
  Object.freeze(["2", "0", "3", "1", "8", "3 is smaller → high=0"]),
  Object.freeze(["3", "0", "0", "0", "3", "Target found"])
]);
const TARGET_3_FINAL =
  "Found at index 0; 3 middle elements inspected (mids 4, 1, 0).";

const TARGET_38_ROWS = Object.freeze([
  Object.freeze(["1", "0", "8", "4", "23", "38 is greater → low=5"]),
  Object.freeze(["2", "5", "8", "6", "38", "Target found"])
]);
const TARGET_38_FINAL =
  "Found at index 6; 2 middle elements inspected (mids 4, 6).";

export const EXERCISES: readonly ConceptCard[] = Object.freeze([
  CONCEPT,
  Object.freeze({
    id: "target-25",
    title: "Target 25 · Absent Value",
    summaryLabel: "3 steps · Not found",
    array: SHARED_ARRAY,
    target: 25,
    notes: SHARED_NOTES,
    referenceRows: TARGET_25_ROWS,
    midsSequence: Object.freeze([4, 6, 5]),
    foundIndex: null,
    inspectedCount: 3,
    final: TARGET_25_FINAL,
    hints: Object.freeze([
      "Start at mid=4 (arr[4]=23). Since 25 is greater than 23, which boundary updates for the next check?",
      "Follow the range from 5..8 down to 5..5. When arr[5]=31 is still greater than 25, what happens to high and why does the loop stop?"
    ]),
    openingPrompt:
      "Target 25 is not in the array. Trace the middle checks and explain when and why the search stops.",
    nextPracticePrompt:
      "Try tracing a boundary search where the target sits at index 0.",
    solutionText: buildSolutionText(TARGET_25_ROWS, TARGET_25_FINAL)
  }),
  Object.freeze({
    id: "target-3",
    title: "Target 3 · Left Boundary",
    summaryLabel: "3 steps · Index 0",
    array: SHARED_ARRAY,
    target: 3,
    notes: SHARED_NOTES,
    referenceRows: TARGET_3_ROWS,
    midsSequence: Object.freeze([4, 1, 0]),
    foundIndex: 0,
    inspectedCount: 3,
    final: TARGET_3_FINAL,
    hints: Object.freeze([
      "Compute the first middle index at mid=4 (arr[4]=23). Since 3 is smaller than 23, how does high change?",
      "With low=0 and high=3, compute floor((0+3)/2), compare arr[mid] with 3, and trace how high reaches 0."
    ]),
    openingPrompt:
      "How does binary search narrow its upper boundary to reach target 3 at the start of the array?",
    nextPracticePrompt:
      "Try tracing a shorter two-step search with target 38.",
    solutionText: buildSolutionText(TARGET_3_ROWS, TARGET_3_FINAL)
  }),
  Object.freeze({
    id: "target-38",
    title: "Target 38 · Two-Step Hit",
    summaryLabel: "2 steps · Index 6",
    array: SHARED_ARRAY,
    target: 38,
    notes: SHARED_NOTES,
    referenceRows: TARGET_38_ROWS,
    midsSequence: Object.freeze([4, 6]),
    foundIndex: 6,
    inspectedCount: 2,
    final: TARGET_38_FINAL,
    hints: Object.freeze([
      "Start by computing the first middle index. What is arr[mid], and how does it compare with 38?",
      "After updating low=5 while high remains 8, what is the new middle index and its value?"
    ]),
    openingPrompt:
      "Trace the middle indices and boundary update needed to locate target 38.",
    nextPracticePrompt:
      "Try tracing an absent target like 25 to practice termination.",
    solutionText: buildSolutionText(TARGET_38_ROWS, TARGET_38_FINAL)
  })
]);

export interface ExerciseSummary {
  id: string;
  title: string;
  target: number;
  summaryLabel: string;
}

export const EXERCISE_SUMMARIES: readonly ExerciseSummary[] = Object.freeze(
  EXERCISES.map(({ id, title, target, summaryLabel }) => ({
    id,
    title,
    target,
    summaryLabel
  }))
);

export function getExerciseById(id?: string): ConceptCard {
  if (!id) return CONCEPT;
  return EXERCISES.find((ex) => ex.id === id) ?? CONCEPT;
}
