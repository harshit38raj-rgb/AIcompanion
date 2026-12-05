import { describe, expect, it } from "vitest";
import {
  ARRAY_VALUES,
  FOUND_INDEX,
  INSPECTED_COUNT,
  MIDS_SEQUENCE,
  TARGET_VALUE,
  TRACE_STEPS,
  getTraceForProblem
} from "../src/3d/traceData.js";
import {
  computeStageSnapshot,
  createStageController
} from "../src/3d/stageController.js";
import { isWebGLAvailable } from "../src/3d/SearchStage.js";

describe("3D traceData reference constants", () => {
  it("matches the reference binary-search solution for target 31", () => {
    expect(ARRAY_VALUES).toEqual([3, 8, 12, 17, 23, 31, 38, 42, 56]);
    expect(TARGET_VALUE).toBe(31);
    expect(MIDS_SEQUENCE).toEqual([4, 6, 5]);
    expect(FOUND_INDEX).toBe(5);
    expect(INSPECTED_COUNT).toBe(3);

    expect(TRACE_STEPS).toHaveLength(4);
    expect(TRACE_STEPS[0]).toMatchObject({
      step: 0,
      low: 0,
      high: 8,
      mid: null,
      discardedIndices: [],
      foundIndex: null
    });
    expect(TRACE_STEPS[1]).toMatchObject({
      step: 1,
      low: 5,
      high: 8,
      mid: 4,
      midValue: 23,
      discardedIndices: [0, 1, 2, 3, 4],
      caption: "mid = floor((0+8)/2) = 4 -> 23 < 31"
    });
    expect(TRACE_STEPS[2]).toMatchObject({
      step: 2,
      low: 5,
      high: 5,
      mid: 6,
      midValue: 38,
      discardedIndices: [0, 1, 2, 3, 4, 7, 8],
      caption: "38 > 31"
    });
    expect(TRACE_STEPS[3]).toMatchObject({
      step: 3,
      low: 5,
      high: 5,
      mid: 5,
      midValue: 31,
      foundIndex: 5,
      caption: "Found at index 5",
      summaryLine: "3 middle elements inspected"
    });
  });

  it("computes consistent steps for other targets such as absent target 25", () => {
    const steps = getTraceForProblem(ARRAY_VALUES, 25);
    expect(steps.map((s) => s.mid).filter((m) => m !== null)).toEqual([4, 6, 5]);
    expect(steps[steps.length - 1].foundIndex).toBeNull();
  });
});

describe("3D stageController privacy & replay controls", () => {
  it("never leaks pointers, mids, discarded bars, or found index before solution reveal", () => {
    const controller = createStageController({
      appState: { runState: "in_progress", solutionRevealed: false }
    });

    // Attempt all playback actions while locked
    controller.play();
    controller.nextStep();
    controller.nextStep();
    controller.restart();

    const snap = controller.getSnapshot();
    expect(snap.locked).toBe(true);
    expect(snap.unlocked).toBe(false);
    expect(snap.showPointers).toBe(false);
    expect(snap.low).toBeNull();
    expect(snap.mid).toBeNull();
    expect(snap.high).toBeNull();
    expect(snap.midValue).toBeNull();
    expect(snap.discardedIndices).toEqual([]);
    expect(snap.foundIndex).toBeNull();
    expect(snap.caption).toBe("");
    expect(snap.summaryLine).toBeNull();
    expect(snap.isPlaying).toBe(false);

    // Even if runState says summary without solutionRevealed=true, keep locked
    const guardSnap = computeStageSnapshot({
      appState: { runState: "summary", solutionRevealed: false },
      stepIndex: 3,
      isPlaying: true
    });
    expect(guardSnap.locked).toBe(true);
    expect(guardSnap.showPointers).toBe(false);
    expect(guardSnap.mid).toBeNull();

    // Even if solutionRevealed is erroneously true during in_progress, keep locked
    const inProgressGuard = computeStageSnapshot({
      appState: { runState: "in_progress", solutionRevealed: true },
      stepIndex: 2
    });
    expect(inProgressGuard.locked).toBe(true);
    expect(inProgressGuard.showPointers).toBe(false);
  });

  it("unlocks replay on summary + solutionRevealed=true and supports step controls + speed", () => {
    const controller = createStageController({
      appState: { runState: "idle", solutionRevealed: false },
      reducedMotion: false
    });

    const unlockedSnap = controller.setAppState({
      runState: "summary",
      solutionRevealed: true
    });
    expect(unlockedSnap.unlocked).toBe(true);
    expect(unlockedSnap.showPointers).toBe(true);
    expect(unlockedSnap.isPlaying).toBe(true);
    expect(unlockedSnap.low).toBe(0);
    expect(unlockedSnap.high).toBe(8);

    const step1 = controller.nextStep();
    expect(step1.stepIndex).toBe(1);
    expect(step1.mid).toBe(4);

    const step2 = controller.nextStep();
    expect(step2.stepIndex).toBe(2);
    expect(step2.mid).toBe(6);

    const step3 = controller.nextStep();
    expect(step3.stepIndex).toBe(3);
    expect(step3.foundIndex).toBe(5);
    expect(step3.isPlaying).toBe(false);

    const backTo2 = controller.prevStep();
    expect(backTo2.stepIndex).toBe(2);

    const fast = controller.setSpeed(2);
    expect(fast.speed).toBe(2);
  });

  it("disables auto-play when reducedMotion is enabled", () => {
    const controller = createStageController({
      appState: { runState: "in_progress", solutionRevealed: false },
      reducedMotion: true
    });
    const snap = controller.setAppState({
      runState: "summary",
      solutionRevealed: true
    });
    expect(snap.unlocked).toBe(true);
    expect(snap.isPlaying).toBe(false);
  });

  it("reset() returns stage to clean locked idle state", () => {
    const controller = createStageController({
      appState: { runState: "summary", solutionRevealed: true }
    });
    controller.nextStep();
    controller.nextStep();
    expect(controller.getSnapshot().mid).toBe(6);

    const afterReset = controller.reset();
    expect(afterReset.locked).toBe(true);
    expect(afterReset.showPointers).toBe(false);
    expect(afterReset.low).toBeNull();
    expect(afterReset.mid).toBeNull();
    expect(afterReset.high).toBeNull();
    expect(afterReset.stepIndex).toBe(0);
    expect(afterReset.isPlaying).toBe(false);
  });
});

describe("3D WebGL availability fallback resilience", () => {
  it("reports WebGL unavailable safely in headless Node without throwing", () => {
    expect(() => isWebGLAvailable()).not.toThrow();
    expect(isWebGLAvailable()).toBe(false);
  });
});
