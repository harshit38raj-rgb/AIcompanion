declare module "../3d/stageController.js" {
  export const VALID_SPEEDS: readonly number[];
  export const LOCKED_STATUS_MESSAGE: string;

  export interface StageAppState {
    runState: string;
    solutionRevealed: boolean;
  }

  export interface StageSnapshot {
    locked: boolean;
    unlocked: boolean;
    array: readonly number[];
    target: number;
    showPointers: boolean;
    low: number | null;
    mid: number | null;
    high: number | null;
    midValue: number | null;
    discardedIndices: number[];
    foundIndex: number | null;
    isPlaying: boolean;
    stepIndex: number;
    totalSteps: number;
    speed: number;
    reducedMotion: boolean;
    caption: string;
    summaryLine: string | null;
    statusMessage: string;
  }

  export interface StageController {
    getSnapshot(): StageSnapshot;
    setAppState(
      nextAppState: StageAppState,
      problemOverride?: { array?: readonly number[]; target?: number }
    ): StageSnapshot;
    play(): StageSnapshot;
    pause(): StageSnapshot;
    togglePlay(): StageSnapshot;
    nextStep(): StageSnapshot;
    prevStep(): StageSnapshot;
    restart(): StageSnapshot;
    setSpeed(nextSpeed: number): StageSnapshot;
    setReducedMotion(value: boolean): StageSnapshot;
    reset(nextProblem?: { array?: readonly number[]; target?: number }): StageSnapshot;
    subscribe(listener: (snap: StageSnapshot) => void): () => void;
  }

  export function isStageUnlocked(appState: StageAppState | null | undefined): boolean;
  export function computeStageSnapshot(options: {
    appState: StageAppState;
    stepIndex?: number;
    isPlaying?: boolean;
    speed?: number;
    reducedMotion?: boolean;
    array?: readonly number[];
    target?: number;
  }): StageSnapshot;
  export function createStageController(initialOptions?: {
    appState?: StageAppState;
    array?: readonly number[];
    target?: number;
    speed?: number;
    reducedMotion?: boolean;
  }): StageController;
}

declare module "../3d/SearchStage.js" {
  import type { StageSnapshot } from "../3d/stageController.js";

  export interface HoverInfo {
    index: number;
    value: number;
    x: number;
    y: number;
  }

  export interface MountedStageHandle {
    update(snapshot: StageSnapshot): void;
    setOrbitEnabled(enabled: boolean): void;
    dispose(): void;
  }

  export function isWebGLAvailable(): boolean;
  export function mountSearchStage(options: {
    canvas: HTMLCanvasElement;
    initialSnapshot: StageSnapshot;
    onHover?: (info: HoverInfo | null) => void;
    onContextLost?: () => void;
    onContextRestored?: () => void;
  }): MountedStageHandle;
}
