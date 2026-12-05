import {
  ARRAY_VALUES,
  TARGET_VALUE,
  getTraceForProblem
} from "./traceData.js";

export const VALID_SPEEDS = Object.freeze([0.5, 1, 2]);
export const LOCKED_STATUS_MESSAGE =
  "The replay unlocks after the solution or a correct answer.";

/**
 * Determines whether the guided replay is unlocked.
 * Hard privacy invariant: NEVER unlocks while idle or in_progress,
 * or whenever solutionRevealed is not strictly true.
 */
export function isStageUnlocked(appState) {
  if (!appState || appState.solutionRevealed !== true) {
    return false;
  }
  return (
    appState.runState === "summary" ||
    appState.runState === "solution_revealed" ||
    appState.runState === "correct_summary"
  );
}

const traceCache = new Map();

function getCachedSteps(array, target) {
  const sig = Array.isArray(array) ? array.join(",") : "";
  const key = `${sig}|${target}`;
  let cached = traceCache.get(key);
  if (!cached) {
    cached = getTraceForProblem(array, target);
    if (traceCache.size > 32) {
      const oldest = traceCache.keys().next().value;
      if (oldest !== undefined) traceCache.delete(oldest);
    }
    traceCache.set(key, cached);
  }
  return cached;
}

/**
 * Pure mapping from read-only app state + replay controls to a sanitized scene snapshot.
 * Before unlock, pointer positions, mid, discarded indices, and foundIndex are guaranteed null/empty.
 */
export function computeStageSnapshot({
  appState,
  stepIndex = 0,
  isPlaying = false,
  speed = 1,
  reducedMotion = false,
  array = ARRAY_VALUES,
  target = TARGET_VALUE
}) {
  const unlocked = isStageUnlocked(appState);
  const steps = getCachedSteps(array, target);
  const totalSteps = steps.length;

  if (!unlocked) {
    return {
      locked: true,
      unlocked: false,
      array,
      target,
      showPointers: false,
      low: null,
      mid: null,
      high: null,
      midValue: null,
      discardedIndices: [],
      foundIndex: null,
      isPlaying: false,
      stepIndex: 0,
      totalSteps,
      speed,
      reducedMotion: Boolean(reducedMotion),
      caption: "",
      summaryLine: null,
      statusMessage: LOCKED_STATUS_MESSAGE
    };
  }

  const clampedIndex = Math.max(0, Math.min(stepIndex, Math.max(0, totalSteps - 1)));
  const currentStep = steps[clampedIndex] ?? {
    step: 0,
    low: null,
    high: null,
    mid: null,
    midValue: null,
    discardedIndices: [],
    foundIndex: null,
    caption: "",
    summaryLine: null
  };

  return {
    locked: false,
    unlocked: true,
    array,
    target,
    showPointers: true,
    low: currentStep.low,
    mid: currentStep.mid,
    high: currentStep.high,
    midValue: currentStep.midValue,
    discardedIndices: [...currentStep.discardedIndices],
    foundIndex: currentStep.foundIndex,
    isPlaying: Boolean(isPlaying),
    stepIndex: clampedIndex,
    totalSteps,
    speed,
    reducedMotion: Boolean(reducedMotion),
    caption: currentStep.caption,
    summaryLine: currentStep.summaryLine,
    statusMessage: currentStep.caption || LOCKED_STATUS_MESSAGE
  };
}

export function createStageController(initialOptions = {}) {
  let appState = initialOptions.appState ?? {
    runState: "idle",
    solutionRevealed: false
  };
  let array = initialOptions.array ?? ARRAY_VALUES;
  let target = initialOptions.target ?? TARGET_VALUE;
  let stepIndex = 0;
  let isPlaying = false;
  let speed = VALID_SPEEDS.includes(initialOptions.speed)
    ? initialOptions.speed
    : 1;
  let reducedMotion = Boolean(initialOptions.reducedMotion);
  let hasAutoPlayed = false;
  const listeners = new Set();

  function getSnapshot() {
    return computeStageSnapshot({
      appState,
      stepIndex,
      isPlaying,
      speed,
      reducedMotion,
      array,
      target
    });
  }

  function notify() {
    const snap = getSnapshot();
    for (const listener of listeners) {
      listener(snap);
    }
    return snap;
  }

  function setAppState(nextAppState, problemOverride) {
    const prevUnlocked = isStageUnlocked(appState);
    if (problemOverride) {
      if (problemOverride.array) array = problemOverride.array;
      if (typeof problemOverride.target === "number") {
        target = problemOverride.target;
      }
    }
    appState = nextAppState ?? { runState: "idle", solutionRevealed: false };
    const nextUnlocked = isStageUnlocked(appState);

    if (!nextUnlocked) {
      stepIndex = 0;
      isPlaying = false;
      hasAutoPlayed = false;
    } else if (!prevUnlocked && nextUnlocked) {
      stepIndex = 0;
      if (!hasAutoPlayed && !reducedMotion) {
        hasAutoPlayed = true;
        isPlaying = true;
      } else {
        isPlaying = false;
      }
    }
    return notify();
  }

  function play() {
    if (!isStageUnlocked(appState)) return getSnapshot();
    const steps = getTraceForProblem(array, target);
    if (stepIndex >= steps.length - 1) {
      stepIndex = 0;
    }
    isPlaying = true;
    return notify();
  }

  function pause() {
    isPlaying = false;
    return notify();
  }

  function togglePlay() {
    if (isPlaying) {
      return pause();
    }
    return play();
  }

  function nextStep() {
    if (!isStageUnlocked(appState)) return getSnapshot();
    const steps = getTraceForProblem(array, target);
    if (stepIndex < steps.length - 1) {
      stepIndex += 1;
    } else {
      isPlaying = false;
    }
    if (stepIndex >= steps.length - 1) {
      isPlaying = false;
    }
    return notify();
  }

  function prevStep() {
    if (!isStageUnlocked(appState)) return getSnapshot();
    isPlaying = false;
    if (stepIndex > 0) {
      stepIndex -= 1;
    }
    return notify();
  }

  function restart() {
    if (!isStageUnlocked(appState)) return getSnapshot();
    stepIndex = 0;
    isPlaying = !reducedMotion;
    return notify();
  }

  function setSpeed(nextSpeed) {
    if (VALID_SPEEDS.includes(nextSpeed)) {
      speed = nextSpeed;
      return notify();
    }
    return getSnapshot();
  }

  function setReducedMotion(value) {
    reducedMotion = Boolean(value);
    if (reducedMotion && isPlaying) {
      isPlaying = false;
    }
    return notify();
  }

  function reset(nextProblem) {
    if (nextProblem) {
      if (nextProblem.array) array = nextProblem.array;
      if (typeof nextProblem.target === "number") {
        target = nextProblem.target;
      }
    }
    appState = { runState: "idle", solutionRevealed: false };
    stepIndex = 0;
    isPlaying = false;
    hasAutoPlayed = false;
    return notify();
  }

  function subscribe(listener) {
    listeners.add(listener);
    listener(getSnapshot());
    return () => {
      listeners.delete(listener);
    };
  }

  return {
    getSnapshot,
    setAppState,
    play,
    pause,
    togglePlay,
    nextStep,
    prevStep,
    restart,
    setSpeed,
    setReducedMotion,
    reset,
    subscribe
  };
}
