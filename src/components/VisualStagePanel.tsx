import { useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Layers,
  Lock,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward
} from "lucide-react";
import {
  LOCKED_STATUS_MESSAGE,
  VALID_SPEEDS,
  createStageController
} from "../3d/stageController.js";
import "../3d/searchStage.css";

export type VisualRunState = "idle" | "in_progress" | "summary";

export interface VisualStageProps {
  runState: VisualRunState;
  solutionRevealed: boolean;
  array: readonly number[];
  target: number;
  resetToken: number;
}

interface StageSnapshot {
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

interface HoverInfo {
  index: number;
  value: number;
  x: number;
  y: number;
}

interface MountedStageHandle {
  update: (snapshot: StageSnapshot) => void;
  setOrbitEnabled: (enabled: boolean) => void;
  dispose: () => void;
}

function Fallback2DStage({
  snapshot,
  hoverInfo,
  onHoverChange
}: {
  snapshot: StageSnapshot;
  hoverInfo: HoverInfo | null;
  onHoverChange: (info: HoverInfo | null) => void;
}) {
  const maxVal = Math.max(...snapshot.array, 1);
  const discarded = new Set(snapshot.discardedIndices);

  return (
    <div
      className="search-stage-2d"
      role="img"
      aria-label={`2D binary search array stage with ${snapshot.array.length} sorted elements and target ${snapshot.target}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-mono text-zinc-400">
          2D Stage View · 0-based indices
        </span>
        <span className="px-2.5 py-1 rounded-md border border-[#39FF14] bg-black text-xs font-mono font-semibold text-[#39FF14] tabular-nums">
          Target: {snapshot.target}
        </span>
      </div>

      <div className="flex-1 flex items-end justify-between gap-1.5 sm:gap-2.5 pt-8 pb-2 px-1">
        {snapshot.array.map((value, index) => {
          const isLow = snapshot.showPointers && snapshot.low === index;
          const isMid = snapshot.showPointers && snapshot.mid === index;
          const isHigh = snapshot.showPointers && snapshot.high === index;
          const isDiscarded = snapshot.showPointers && discarded.has(index);
          const isFound = snapshot.showPointers && snapshot.foundIndex === index;
          const heightPct = Math.round(24 + (value / maxVal) * 66);

          const updateHover = (el: HTMLElement) => {
            const rect = el.getBoundingClientRect();
            const parentRect =
              el.parentElement?.parentElement?.getBoundingClientRect();
            onHoverChange({
              index,
              value,
              x: parentRect ? rect.left - parentRect.left + rect.width / 2 : 0,
              y: parentRect ? rect.top - parentRect.top + 28 : 0
            });
          };

          return (
            <div
              key={index}
              tabIndex={0}
              role="group"
              aria-label={`Array index ${index}, value ${value}${isFound ? ", target found" : isMid ? ", mid" : isDiscarded ? ", discarded" : ""}`}
              className="flex-1 h-full flex flex-col items-center justify-end min-w-0 rounded-md focus-visible:outline-2 focus-visible:outline-[#39FF14]"
              onMouseEnter={(e) => updateHover(e.currentTarget)}
              onMouseLeave={() => onHoverChange(null)}
              onFocus={(e) => updateHover(e.currentTarget)}
              onBlur={() => onHoverChange(null)}
            >
              <div className="min-h-[22px] flex items-center justify-center gap-0.5 mb-1">
                {isLow && (
                  <span className="px-1 py-0.5 text-[10px] font-mono font-bold bg-blue-500 text-black rounded">
                    L
                  </span>
                )}
                {isMid && (
                  <span className="px-1 py-0.5 text-[10px] font-mono font-bold bg-amber-400 text-black rounded">
                    M
                  </span>
                )}
                {isHigh && (
                  <span className="px-1 py-0.5 text-[10px] font-mono font-bold bg-green-500 text-black rounded">
                    H
                  </span>
                )}
              </div>

              <span
                className={`text-xs font-mono font-semibold tabular-nums mb-1 ${
                  isFound
                    ? "text-[#39FF14]"
                    : isDiscarded
                    ? "text-zinc-400"
                    : "text-zinc-100"
                }`}
              >
                {value}
              </span>

              <div
                style={{ height: `${heightPct}%` }}
                className={`search-stage-2d-bar w-full max-w-[44px] rounded-t-md border ${
                  isFound
                    ? "bg-[#39FF14] border-[#A6FF96] search-stage-found-ring"
                    : isMid
                    ? "bg-amber-400/70 border-amber-300"
                    : isDiscarded
                    ? "bg-zinc-800/70 border-zinc-700/50 opacity-35 translate-y-1.5"
                    : "bg-slate-600/80 border-slate-400/60"
                }`}
              />

              <span className="mt-1.5 text-[11px] font-mono tabular-nums text-zinc-400">
                {index}
              </span>
            </div>
          );
        })}
      </div>

      {hoverInfo && (
        <div
          className="search-stage-tooltip"
          style={{ left: hoverInfo.x, top: hoverInfo.y }}
        >
          index {hoverInfo.index}, value {hoverInfo.value}
        </div>
      )}
    </div>
  );
}

export function VisualStagePanel({
  runState,
  solutionRevealed,
  array,
  target,
  resetToken
}: VisualStageProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<MountedStageHandle | null>(null);

  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  const controller = useMemo(
    () =>
      createStageController({
        appState: { runState, solutionRevealed },
        array,
        target,
        reducedMotion
      }),
    // Controller instance stays stable across props; updates are pushed via effects.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [snapshot, setSnapshot] = useState<StageSnapshot>(() =>
    controller.getSnapshot()
  );
  const [prefer2D, setPrefer2D] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [hasScrolledIntoView, setHasScrolledIntoView] = useState(false);
  const [orbitEnabled, setOrbitEnabled] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null);

  // Sync controller subscription
  useEffect(() => {
    return controller.subscribe((next: StageSnapshot) => {
      setSnapshot(next);
    });
  }, [controller]);

  // Listen to prefers-reduced-motion changes
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      setReducedMotion(mq.matches);
      controller.setReducedMotion(mq.matches);
    };
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [controller]);

  // Reset controller explicitly when Start New Run or exercise switches
  useEffect(() => {
    controller.reset({ array, target });
    setHoverInfo(null);
  }, [controller, resetToken, array, target]);

  // Sync read-only app state { runState, solutionRevealed }
  useEffect(() => {
    controller.setAppState({ runState, solutionRevealed }, { array, target });
  }, [controller, runState, solutionRevealed, array, target]);

  // Lazy-load 3D module only when panel scrolls into view
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setHasScrolledIntoView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setHasScrolledIntoView(true);
          observer.disconnect();
        }
      },
      { rootMargin: "120px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const show2D = prefer2D || webglFailed;

  // Dynamically import and mount Three.js SearchStage
  useEffect(() => {
    if (!hasScrolledIntoView || show2D) {
      if (stageRef.current) {
        stageRef.current.dispose();
        stageRef.current = null;
      }
      return;
    }

    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) return;

    (async () => {
      try {
        const mod = await import("../3d/SearchStage.js");
        if (cancelled) return;
        if (!mod.isWebGLAvailable()) {
          setWebglFailed(true);
          return;
        }
        const handle = mod.mountSearchStage({
          canvas,
          initialSnapshot: controller.getSnapshot(),
          onHover: (info: HoverInfo | null) => setHoverInfo(info),
          onContextLost: () => setWebglFailed(true),
          onContextRestored: () => setWebglFailed(false)
        });
        if (cancelled) {
          handle.dispose();
          return;
        }
        stageRef.current = handle;
        handle.setOrbitEnabled(orbitEnabled);
      } catch {
        if (!cancelled) {
          setWebglFailed(true);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (stageRef.current) {
        stageRef.current.dispose();
        stageRef.current = null;
      }
    };
  }, [hasScrolledIntoView, show2D, controller]);

  // Push snapshot updates to mounted Three.js scene
  useEffect(() => {
    stageRef.current?.update(snapshot);
  }, [snapshot]);

  // Push orbit toggle to Three.js scene
  useEffect(() => {
    stageRef.current?.setOrbitEnabled(orbitEnabled);
  }, [orbitEnabled]);

  // Timed replay stepping while playing
  useEffect(() => {
    if (!snapshot.unlocked || !snapshot.isPlaying) return;
    const stepDelayMs = Math.round(1450 / (snapshot.speed || 1));
    const timer = window.setTimeout(() => {
      controller.nextStep();
    }, stepDelayMs);
    return () => window.clearTimeout(timer);
  }, [
    snapshot.unlocked,
    snapshot.isPlaying,
    snapshot.stepIndex,
    snapshot.speed,
    controller
  ]);

  const atFirstStep = snapshot.stepIndex === 0;
  const atLastStep = snapshot.stepIndex >= snapshot.totalSteps - 1;

  return (
    <section
      id="visual-stage"
      ref={sectionRef}
      aria-labelledby="visual-stage-heading"
      className="bg-[#070B07] border border-[#1B2E1B] rounded-xl p-6 sm:p-7"
    >
      <div className="pb-4 border-b border-[#192919] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="visual-stage-heading"
            className="text-xl font-bold tracking-tight text-zinc-50"
          >
            Visual stage
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            {snapshot.unlocked
              ? `Guided replay for target ${snapshot.target} across ${snapshot.array.length} sorted elements.`
              : LOCKED_STATUS_MESSAGE}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!show2D && (
            <button
              type="button"
              onClick={() => setOrbitEnabled((prev) => !prev)}
              aria-pressed={orbitEnabled}
              disabled={snapshot.isPlaying}
              title={
                snapshot.isPlaying
                  ? "Orbit camera is paused during replay"
                  : "Toggle camera orbit"
              }
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                orbitEnabled
                  ? "bg-[#0D260A] border-[#39FF14] text-[#39FF14]"
                  : "bg-black border-[#1E331E] text-zinc-300 hover:text-zinc-50 hover:border-[#39FF14]/50"
              }`}
            >
              <Orbit className="w-3.5 h-3.5" aria-hidden="true" />
              Orbit
            </button>
          )}

          <button
            type="button"
            onClick={() => setPrefer2D((prev) => !prev)}
            aria-pressed={prefer2D}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg bg-black hover:bg-[#101C10] text-zinc-200 border border-[#1E331E] hover:border-[#39FF14]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {show2D ? (
              <>
                <Box className="w-3.5 h-3.5 text-[#39FF14]" aria-hidden="true" />
                <span>Show 3D</span>
              </>
            ) : (
              <>
                <Layers
                  className="w-3.5 h-3.5 text-[#39FF14]"
                  aria-hidden="true"
                />
                <span>Reduce 3D / Show 2D</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="mt-4 search-stage-viewport">
        <img
          src="/assets/aistudio/lucid-origin_A_stylised_fantasy_vault_interior_for_a_puzzle-learning_game_nine_identical_wood-0_ce7f1e77.jpg"
          alt=""
          aria-hidden="true"
          className="search-stage-bg-image"
        />
        <div className="search-stage-bg-scrim" aria-hidden="true" />
        {show2D ? (
          <Fallback2DStage
            snapshot={snapshot}
            hoverInfo={hoverInfo}
            onHoverChange={setHoverInfo}
          />
        ) : (
          <>
            <canvas
              ref={canvasRef}
              className="search-stage-canvas"
              role="img"
              aria-label={`3D binary search stage showing ${snapshot.array.length} sorted bars for target ${snapshot.target}. ${
                snapshot.unlocked ? snapshot.caption : LOCKED_STATUS_MESSAGE
              }`}
            />
            {hoverInfo && (
              <div
                className="search-stage-tooltip"
                style={{ left: hoverInfo.x, top: hoverInfo.y }}
              >
                index {hoverInfo.index}, value {hoverInfo.value}
              </div>
            )}
          </>
        )}
      </div>

      <div className="mt-4 flex flex-col gap-3">
        <div
          aria-live="polite"
          className="rounded-lg border border-[#192919] bg-black px-4 py-3 flex flex-wrap items-center justify-between gap-2"
        >
          <div className="text-sm text-zinc-100 font-medium">
            {snapshot.unlocked ? (
              <span>
                <span className="font-mono text-[#39FF14] mr-2 tabular-nums">
                  Step {snapshot.stepIndex}/{Math.max(0, snapshot.totalSteps - 1)}:
                </span>
                <span className="font-mono">{snapshot.caption}</span>
              </span>
            ) : (
              <span className="text-zinc-300">
                Hover any bar to inspect its index and value.{" "}
                <span className="text-zinc-400">
                  To activate replay, submit a correct trace or click{" "}
                  <strong className="text-[#39FF14] font-semibold">
                    Show Solution
                  </strong>{" "}
                  in the{" "}
                  <a
                    href="#tutor-workspace"
                    className="underline underline-offset-2 text-zinc-200 hover:text-[#39FF14]"
                  >
                    Your tutor
                  </a>{" "}
                  panel above.
                </span>
              </span>
            )}
          </div>
          {snapshot.unlocked && snapshot.summaryLine && (
            <span className="text-xs font-mono font-semibold text-[#39FF14]">
              {snapshot.summaryLine}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => controller.togglePlay()}
              disabled={!snapshot.unlocked}
              title={
                snapshot.unlocked
                  ? snapshot.isPlaying
                    ? "Pause replay"
                    : "Play replay"
                  : "Solve the problem or click Show Solution in Your tutor to unlock"
              }
              className={`inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                snapshot.unlocked
                  ? "bg-[#39FF14] hover:bg-[#5CFF3B] text-black cursor-pointer"
                  : "bg-zinc-900 text-zinc-400 border border-zinc-800 cursor-not-allowed"
              }`}
            >
              {!snapshot.unlocked ? (
                <>
                  <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Play (Locked)</span>
                </>
              ) : snapshot.isPlaying ? (
                <>
                  <Pause className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Play</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => controller.prevStep()}
              disabled={!snapshot.unlocked || atFirstStep}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-3 py-2 rounded-lg bg-black hover:bg-[#101C10] text-zinc-100 border border-[#1E331E] text-xs font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SkipBack className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Previous step</span>
            </button>

            <button
              type="button"
              onClick={() => controller.nextStep()}
              disabled={!snapshot.unlocked || atLastStep}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-3 py-2 rounded-lg bg-black hover:bg-[#101C10] text-zinc-100 border border-[#1E331E] text-xs font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Next step</span>
              <SkipForward className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => controller.restart()}
              disabled={!snapshot.unlocked}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-3 py-2 rounded-lg bg-black hover:bg-[#101C10] text-zinc-100 border border-[#1E331E] text-xs font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Restart</span>
            </button>
          </div>

          <div
            className="inline-flex items-center gap-1 p-1 bg-black border border-[#1E331E] rounded-lg"
            role="group"
            aria-label="Replay speed"
          >
            {VALID_SPEEDS.map((spd) => (
              <button
                key={spd}
                type="button"
                disabled={!snapshot.unlocked}
                aria-pressed={snapshot.speed === spd}
                onClick={() => controller.setSpeed(spd)}
                className={`px-2.5 py-1.5 min-h-[34px] text-xs font-mono font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  snapshot.speed === spd
                    ? "bg-[#39FF14] text-black"
                    : "text-zinc-300 hover:text-zinc-50"
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>
        </div>

        {snapshot.unlocked && (
          <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block w-2.5 h-2.5 rounded-sm bg-blue-500"
                aria-hidden="true"
              />
              LOW
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block w-2.5 h-2.5 rounded-sm bg-amber-400"
                aria-hidden="true"
              />
              MID
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block w-2.5 h-2.5 rounded-sm bg-green-500"
                aria-hidden="true"
              />
              HIGH
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
