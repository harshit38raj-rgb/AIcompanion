import { Suspense, lazy, useCallback, useEffect, useState } from "react";
import { CheckCircle2, BookOpen, Compass } from "lucide-react";
import {
  CONCEPT,
  EXERCISE_SUMMARIES,
  type ConceptCard,
  type ExerciseSummary
} from "./concept.ts";
import type {
  AssessmentSummary,
  PublicRunState,
  TurnReply
} from "./state-machine.ts";
import { ConceptPanel } from "./components/ConceptPanel.tsx";
import { TutorPanel, type ChatMessage } from "./components/TutorPanel.tsx";
import type { RunHistoryRecord } from "./components/ProgressDashboard.tsx";
import {
  GamingBackdrop,
  type BackdropFxMode
} from "./components/GamingBackdrop.tsx";
import { AudioStageBar } from "./components/AudioStageBar.tsx";
import { readStorageString, writeStorageString } from "./utils/storage.ts";
import { DiagramExplainerPanel } from "./components/BinarySearchDiagrams.tsx";

const VisualStagePanel = lazy(() =>
  import("./components/VisualStagePanel.tsx").then((m) => ({
    default: m.VisualStagePanel
  }))
);
const FlashcardsPanel = lazy(() =>
  import("./components/FlashcardsPanel.tsx").then((m) => ({
    default: m.FlashcardsPanel
  }))
);
const ProgressDashboard = lazy(() =>
  import("./components/ProgressDashboard.tsx").then((m) => ({
    default: m.ProgressDashboard
  }))
);
const AiChatPanel = lazy(() =>
  import("./components/AiChatPanel.tsx").then((m) => ({
    default: m.AiChatPanel
  }))
);

const HISTORY_STORAGE_KEY = "binary-search-companion-run-history-v1";
const FX_MODE_STORAGE_KEY = "gaming-backdrop-fx-v1";

function loadSavedFxMode(): BackdropFxMode {
  const raw = readStorageString(FX_MODE_STORAGE_KEY);
  if (raw === "full" || raw === "subtle" || raw === "off") {
    return raw;
  }
  return "full";
}

const INITIAL_STATE: PublicRunState = {
  turnCount: 0,
  hintCount: 0,
  clarifyUsed: false,
  hintGivenEver: false,
  runEnded: false,
  assessment: null
};

const VALID_OUTCOMES = new Set<AssessmentSummary["label"]>([
  "Demonstrated Understanding",
  "Developing",
  "Getting Started"
]);

function loadSavedHistory(): RunHistoryRecord[] {
  try {
    const raw = readStorageString(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is RunHistoryRecord =>
        Boolean(item) &&
        typeof item.id === "string" &&
        typeof item.exerciseId === "string" &&
        typeof item.exerciseTitle === "string" &&
        typeof item.target === "number" &&
        Number.isFinite(item.target) &&
        typeof item.outcome === "string" &&
        VALID_OUTCOMES.has(item.outcome as AssessmentSummary["label"]) &&
        typeof item.turnsUsed === "number" &&
        Number.isFinite(item.turnsUsed) &&
        typeof item.hintsUsed === "number" &&
        Number.isFinite(item.hintsUsed) &&
        typeof item.completedAt === "string"
    );
  } catch {
    return [];
  }
}

function getMoveLabel(reply: TurnReply): string {
  if (reply.action === "solution") return "Worked Solution";
  if (reply.action === "summary") return "Assessment";
  if (reply.action === "clarify") return "Clarification";
  if (reply.action === "hint") return `Hint ${reply.state.hintCount}`;
  return "Redirect";
}

function CompletionIcon({
  level
}: {
  level?: AssessmentSummary["label"];
}) {
  if (level === "Demonstrated Understanding") {
    return (
      <CheckCircle2
        className="w-3.5 h-3.5 text-[#39FF14] shrink-0"
        aria-label="Demonstrated Understanding"
      />
    );
  }
  if (level === "Developing") {
    return (
      <Compass
        className="w-3.5 h-3.5 text-sky-400 shrink-0"
        aria-label="Developing"
      />
    );
  }
  if (level === "Getting Started") {
    return (
      <BookOpen
        className="w-3.5 h-3.5 text-amber-300 shrink-0"
        aria-label="Getting Started"
      />
    );
  }
  return null;
}

export default function App() {
  const [runId, setRunId] = useState<string>("");
  const [resetToken, setResetToken] = useState<number>(0);
  const [exercises, setExercises] =
    useState<readonly ExerciseSummary[]>(EXERCISE_SUMMARIES);
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>(
    CONCEPT.id
  );
  const [concept, setConcept] = useState<ConceptCard>(CONCEPT);
  const [runState, setRunState] = useState<PublicRunState>(INITIAL_STATE);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [initializing, setInitializing] = useState(true);
  const [fallbackBanner, setFallbackBanner] = useState(false);
  const [summary, setSummary] = useState<AssessmentSummary | null>(null);
  const [runHistory, setRunHistory] = useState<RunHistoryRecord[]>(() =>
    loadSavedHistory()
  );
  const [fxMode, setFxMode] = useState<BackdropFxMode>(() => loadSavedFxMode());

  useEffect(() => {
    writeStorageString(FX_MODE_STORAGE_KEY, fxMode);
  }, [fxMode]);

  useEffect(() => {
    writeStorageString(
      HISTORY_STORAGE_KEY,
      JSON.stringify(runHistory.slice(0, 50))
    );
  }, [runHistory]);

  const startRun = useCallback(
    async (exerciseIdOverride?: string) => {
      const targetExerciseId = exerciseIdOverride ?? selectedExerciseId;
      setSelectedExerciseId(targetExerciseId);
      setInitializing(true);
      setBusy(false);
      setFallbackBanner(false);
      setSummary(null);
      setRunState(INITIAL_STATE);
      setResetToken((prev) => prev + 1);
      setAnswer("");
      try {
        const response = await fetch("/api/run", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ exerciseId: targetExerciseId })
        });
        if (!response.ok) {
          throw new Error("Could not start a run");
        }
        const data = (await response.json()) as {
          runId: string;
          state: PublicRunState;
          concept: ConceptCard;
          exercises?: ExerciseSummary[];
        };
        const activeConcept = data.concept ?? CONCEPT;
        setRunId(data.runId);
        setConcept(activeConcept);
        if (data.exercises?.length) {
          setExercises(data.exercises);
        }
        setRunState(data.state);
        setMessages([
          {
            id: `${data.runId}-welcome`,
            who: "tutor",
            moveLabel: "Prompt",
            text: activeConcept.openingPrompt
          }
        ]);
      } catch {
        setMessages([
          {
            id: "init-error",
            who: "tutor",
            text: "Unable to start the tutor. Check that the app server is running."
          }
        ]);
      } finally {
        setInitializing(false);
      }
    },
    [selectedExerciseId]
  );

  useEffect(() => {
    void startRun(CONCEPT.id);
    // Initial run bootstrap on mount only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSubmit(showSolution = false) {
    if (busy || runState.runEnded || initializing || !runId) return;

    const submittedText = showSolution ? "Show Solution" : answer;
    const msgPrefix = `${runId}-${Date.now()}`;

    setBusy(true);
    setMessages((prev) => [
      ...prev,
      { id: `${msgPrefix}-learner`, who: "learner", text: submittedText }
    ]);

    const postTutorTurn = async (targetRunId: string) => {
      const response = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          runId: targetRunId,
          message: showSolution ? "" : answer,
          showSolution
        })
      });
      const raw = await response.text();
      let parsed: (TurnReply & { error?: string }) | null = null;
      try {
        parsed = raw ? (JSON.parse(raw) as TurnReply & { error?: string }) : null;
      } catch {
        parsed = null;
      }
      return { response, data: parsed, raw };
    };

    try {
      let activeRunId = runId;
      let { response, data, raw } = await postTutorTurn(activeRunId);

      // If the backend restarted or evicted the in-memory run, silently start a fresh run and retry once.
      if (response.status === 404) {
        const refreshRes = await fetch("/api/run", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ exerciseId: concept.id })
        });
        if (refreshRes.ok) {
          const refreshData = (await refreshRes.json()) as {
            runId: string;
            state: PublicRunState;
          };
          activeRunId = refreshData.runId;
          setRunId(activeRunId);
          setRunState(refreshData.state);
          ({ response, data, raw } = await postTutorTurn(activeRunId));
        }
      }

      if (!response.ok || !data) {
        const errMsg =
          response.status === 429
            ? "Too many requests in a short window. Please wait a few seconds and try again."
            : data?.error ||
              (raw && raw.length < 180 ? raw : null) ||
              "The tutor service is temporarily unavailable. Please try again.";
        throw new Error(errMsg);
      }

      if (data.fallback) {
        setFallbackBanner(true);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `${msgPrefix}-tutor`,
          who: "tutor",
          moveLabel: getMoveLabel(data),
          text: data.message,
          isSolution:
            data.action === "solution" || data.message === concept.solutionText
        }
      ]);
      setRunState(data.state);
      if (data.summary) {
        setSummary(data.summary);
        const record: RunHistoryRecord = {
          id: `${activeRunId}-${Date.now()}`,
          exerciseId: concept.id,
          exerciseTitle: concept.title,
          target: concept.target,
          outcome: data.summary.label,
          turnsUsed: data.state.turnCount,
          hintsUsed: data.state.hintCount,
          completedAt: new Date().toISOString()
        };
        setRunHistory((prev) => [record, ...prev].slice(0, 50));
      }
      setAnswer("");
    } catch (err) {
      const errorText =
        err instanceof Error && err.message
          ? err.message
          : "The tutor service is temporarily unavailable. Please try again.";
      setMessages((prev) => [
        ...prev,
        {
          id: `${msgPrefix}-err`,
          who: "tutor",
          text: errorText
        }
      ]);
    } finally {
      setBusy(false);
    }
  }

  function handleAppendDraft(text: string) {
    setAnswer((prev) => {
      const next = prev.trim() ? `${prev.trimEnd()}\n${text}` : text;
      return next.slice(0, 1500);
    });
  }

  const completedByExercise: Record<string, AssessmentSummary["label"]> = {};
  const rank: Record<AssessmentSummary["label"], number> = {
    "Demonstrated Understanding": 3,
    Developing: 2,
    "Getting Started": 1
  };
  for (const item of runHistory) {
    const existing = completedByExercise[item.exerciseId];
    if (!existing || rank[item.outcome] > rank[existing]) {
      completedByExercise[item.exerciseId] = item.outcome;
    }
  }

  const currentIdx = exercises.findIndex((ex) => ex.id === selectedExerciseId);
  const nextExercise =
    exercises.length > 1
      ? exercises[(currentIdx + 1) % exercises.length]
      : undefined;

  const completedCount = Object.keys(completedByExercise).length;

  const visualRunState = runState.runEnded
    ? "summary"
    : runState.turnCount > 0
    ? "in_progress"
    : "idle";
  const visualSolutionRevealed = runState.runEnded && Boolean(summary);

  return (
    <div className="relative min-h-screen bg-black text-zinc-50">
      <a
        href="#tutor-workspace"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#39FF14] focus:text-black focus:text-sm focus:font-semibold"
      >
        Skip to workspace
      </a>
      <GamingBackdrop fxMode={fxMode} />
      <div className="relative z-10 min-h-screen flex flex-col">
        <header className="bg-[#050805]/85 backdrop-blur-md border-b border-[#1A2B1A]">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
            <a
              href="#top"
              className="font-display text-lg font-bold tracking-tight text-[#39FF14] whitespace-nowrap shrink-0"
            >
              Teach, Don’t Tell
            </a>

          <nav
            aria-label="Workspace sections"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-300"
          >
            <a
              href="#tutor-workspace"
              className="hover:text-[#39FF14] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Tutor
            </a>
            <a
              href="#visual-stage"
              className="hover:text-[#39FF14] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Visual Stage
            </a>
            <a
              href="#diagrams"
              className="hover:text-[#39FF14] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Diagrams
            </a>
            <a
              href="#flashcards"
              className="hover:text-[#39FF14] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Flashcards
            </a>
            <a
              href="#progress-dashboard"
              className="hover:text-[#39FF14] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Progress
            </a>
            <a
              href="#ai-chat"
              className="hover:text-[#39FF14] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              AI Chat
            </a>
          </nav>

          <button
            type="button"
            onClick={() => void startRun()}
            disabled={initializing || busy}
            className="px-4 py-2 min-h-[40px] text-sm font-semibold text-black bg-[#39FF14] hover:bg-[#5CFF3B] rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Start New Run
          </button>
        </div>
      </header>

      <nav
        aria-label="Mobile workspace sections"
        className="md:hidden bg-[#050805]/85 border-b border-[#1A2B1A] px-4 py-2 flex items-center gap-4 overflow-x-auto text-xs font-medium text-zinc-300"
      >
        <a href="#tutor-workspace" className="hover:text-[#39FF14] whitespace-nowrap shrink-0 py-1">Tutor</a>
        <a href="#visual-stage" className="hover:text-[#39FF14] whitespace-nowrap shrink-0 py-1">Visual Stage</a>
        <a href="#diagrams" className="hover:text-[#39FF14] whitespace-nowrap shrink-0 py-1">Diagrams</a>
        <a href="#flashcards" className="hover:text-[#39FF14] whitespace-nowrap shrink-0 py-1">Flashcards</a>
        <a href="#progress-dashboard" className="hover:text-[#39FF14] whitespace-nowrap shrink-0 py-1">Progress</a>
        <a href="#ai-chat" className="hover:text-[#39FF14] whitespace-nowrap shrink-0 py-1">AI Chat</a>
      </nav>

      <main
        id="top"
        className="flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-8 py-7 sm:py-9 space-y-8"
      >
        <AudioStageBar fxMode={fxMode} onFxModeChange={setFxMode} />

        <div>
          <section className="max-w-3xl mb-6">
            <p className="text-sm font-medium text-[#39FF14]">
              AI Learning Companion
            </p>
            <h1 className="mt-1 text-2xl sm:text-4xl font-bold tracking-tight text-zinc-50 [text-wrap:balance]">
              Work through binary search one decision at a time.
            </h1>
            <p className="mt-2 text-sm sm:text-base text-zinc-300 max-w-2xl">
              Trace the middle-index sequence, boundary updates, outcome, and
              inspected count for target{" "}
              <span className="font-mono font-semibold text-[#39FF14] tabular-nums">
                {concept.target}
              </span>{" "}
              in up to three guided turns.
            </p>
          </section>

          <section
            aria-label="Practice exercise selector"
            className="mb-6 pb-5 border-b border-[#192919] flex flex-col gap-3"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-xs font-semibold text-zinc-300">
                Practice exercises
              </span>
              <span className="text-xs text-zinc-400 font-mono tabular-nums">
                {completedCount}/{exercises.length} completed
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {exercises.map((ex) => {
                const active = ex.id === selectedExerciseId;
                const achieved = completedByExercise[ex.id];
                return (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => void startRun(ex.id)}
                    disabled={busy || initializing}
                    aria-pressed={active}
                    className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer disabled:opacity-60 ${
                      active
                        ? "bg-[#0B1F09] border-[#39FF14] text-zinc-50"
                        : "bg-[#070B07] border-[#1B2E1B] text-zinc-300 hover:border-[#39FF14]/60 hover:text-zinc-100"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold truncate">
                        {ex.title}
                      </span>
                      <CompletionIcon level={achieved} />
                    </div>
                    <span className="mt-0.5 block text-xs font-mono tabular-nums text-zinc-400">
                      {ex.summaryLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5">
              <ConceptPanel
                concept={concept}
                runEnded={runState.runEnded}
                onAppendDraft={handleAppendDraft}
              />
            </div>
            <div className="lg:col-span-7">
              <TutorPanel
                concept={concept}
                messages={messages}
                state={runState}
                answer={answer}
                onAnswerChange={setAnswer}
                onSubmit={(showSol) => void handleSubmit(Boolean(showSol))}
                onStartNewRun={() => void startRun()}
                onNextExercise={
                  nextExercise
                    ? () => void startRun(nextExercise.id)
                    : undefined
                }
                nextExerciseTitle={nextExercise?.title}
                busy={busy}
                initializing={initializing}
                fallbackBanner={fallbackBanner}
                summary={summary}
              />
            </div>
          </div>
        </div>

        <Suspense
          fallback={
            <div className="rounded-xl border border-[#1B2E1B] bg-[#070B07] p-6 text-sm text-zinc-400">
              Loading visual stage…
            </div>
          }
        >
          <VisualStagePanel
            runState={visualRunState}
            solutionRevealed={visualSolutionRevealed}
            array={concept.array}
            target={concept.target}
            resetToken={resetToken}
          />
        </Suspense>

        <DiagramExplainerPanel />

        <Suspense fallback={null}>
          <FlashcardsPanel />
        </Suspense>

        <Suspense fallback={null}>
          <ProgressDashboard
            exercises={exercises}
            history={runHistory}
            onSelectExercise={(exerciseId) => void startRun(exerciseId)}
            onClearHistory={() => setRunHistory([])}
          />
        </Suspense>

        <Suspense fallback={null}>
          <AiChatPanel />
        </Suspense>
      </main>
      </div>
    </div>
  );
}
