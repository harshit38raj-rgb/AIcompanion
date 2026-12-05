import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Compass,
  Trash2
} from "lucide-react";
import type { ExerciseSummary } from "../concept.ts";
import type { AssessmentSummary } from "../state-machine.ts";

export interface RunHistoryRecord {
  id: string;
  exerciseId: string;
  exerciseTitle: string;
  target: number;
  outcome: AssessmentSummary["label"];
  turnsUsed: number;
  hintsUsed: number;
  completedAt: string;
}

interface ProgressDashboardProps {
  exercises: readonly ExerciseSummary[];
  history: RunHistoryRecord[];
  onSelectExercise: (exerciseId: string) => void;
  onClearHistory: () => void;
}

type OutcomeFilter = "all" | AssessmentSummary["label"];

const OUTCOME_RANK: Record<AssessmentSummary["label"], number> = {
  "Demonstrated Understanding": 3,
  Developing: 2,
  "Getting Started": 1
};

function OutcomeLabel({ outcome }: { outcome: AssessmentSummary["label"] }) {
  if (outcome === "Demonstrated Understanding") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#39FF14] whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Demonstrated</span>
      </span>
    );
  }
  if (outcome === "Developing") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-sky-400 whitespace-nowrap">
        <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Developing</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-amber-300 whitespace-nowrap">
      <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Getting Started</span>
    </span>
  );
}

function formatCompletedTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: "2-digit",
      minute: "2-digit"
    }).format(new Date(iso));
  } catch {
    return "—";
  }
}

export function ProgressDashboard({
  exercises,
  history,
  onSelectExercise,
  onClearHistory
}: ProgressDashboardProps) {
  const [filter, setFilter] = useState<OutcomeFilter>("all");

  const stats = useMemo(() => {
    const completedIds = new Set(history.map((r) => r.exerciseId));
    const independentCount = history.filter(
      (r) => r.outcome === "Demonstrated Understanding"
    ).length;
    const totalTurns = history.reduce((acc, r) => acc + r.turnsUsed, 0);
    const avgTurns =
      history.length > 0 ? (totalTurns / history.length).toFixed(1) : "—";

    return {
      completedExercises: completedIds.size,
      totalRuns: history.length,
      independentCount,
      avgTurns
    };
  }, [history]);

  const exerciseStats = useMemo(() => {
    const grouped = new Map<
      string,
      { attempts: number; best: RunHistoryRecord | null }
    >();
    for (const run of history) {
      const current = grouped.get(run.exerciseId) ?? { attempts: 0, best: null };
      current.attempts += 1;
      if (
        !current.best ||
        OUTCOME_RANK[run.outcome] > OUTCOME_RANK[current.best.outcome]
      ) {
        current.best = run;
      }
      grouped.set(run.exerciseId, current);
    }
    return exercises.map((ex) => {
      const entry = grouped.get(ex.id);
      return {
        exercise: ex,
        attempts: entry?.attempts ?? 0,
        best: entry?.best ?? null
      };
    });
  }, [exercises, history]);

  const filteredHistory = useMemo(() => {
    if (filter === "all") return history;
    return history.filter((r) => r.outcome === filter);
  }, [history, filter]);

  return (
    <section
      id="progress-dashboard"
      aria-labelledby="progress-heading"
      className="bg-[#070B07] border border-[#1B2E1B] rounded-xl overflow-hidden"
    >
      <div className="px-6 sm:px-7 py-5 border-b border-[#192919] flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2
            id="progress-heading"
            className="text-xl font-bold tracking-tight text-zinc-50"
          >
            Your progress dashboard
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            Session mastery across all binary-search scenarios, turn efficiency,
            and recent runs.
          </p>
        </div>
        {history.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:text-zinc-50 bg-black hover:bg-[#101C10] border border-[#1E331E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            Clear history
          </button>
        )}
      </div>

      <dl className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#192919] border-b border-[#192919]">
        <div className="px-6 py-4">
          <dt className="text-xs font-medium text-zinc-400">
            Exercises attempted
          </dt>
          <dd className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-[#39FF14]">
            {stats.completedExercises}
            <span className="text-base text-zinc-500">/{exercises.length}</span>
          </dd>
        </div>
        <div className="px-6 py-4">
          <dt className="text-xs font-medium text-zinc-400">Completed runs</dt>
          <dd className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-zinc-50">
            {stats.totalRuns}
          </dd>
        </div>
        <div className="px-6 py-4">
          <dt className="text-xs font-medium text-zinc-400">
            Independent solves
          </dt>
          <dd className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-zinc-50">
            {stats.independentCount}
          </dd>
        </div>
        <div className="px-6 py-4">
          <dt className="text-xs font-medium text-zinc-400">
            Average turns / run
          </dt>
          <dd className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-zinc-50">
            {stats.avgTurns}
          </dd>
        </div>
      </dl>

      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#192919]">
        <div className="lg:col-span-5 p-6 sm:p-7">
          <h3 className="text-sm font-semibold text-zinc-100 mb-3">
            Mastery by exercise
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#192919] text-xs text-zinc-400">
                  <th className="py-2 pr-3 font-medium">Scenario</th>
                  <th className="py-2 px-2 font-medium">Best level</th>
                  <th className="py-2 pl-2 text-right font-medium">Runs</th>
                  <th className="py-2 pl-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#152215]">
                {exerciseStats.map(({ exercise, attempts, best }) => (
                  <tr key={exercise.id} className="hover:bg-[#0D160D]">
                    <td className="py-2.5 pr-3">
                      <span className="font-medium text-zinc-100 block">
                        {exercise.title}
                      </span>
                      <span className="text-xs font-mono tabular-nums text-zinc-400">
                        {exercise.summaryLabel}
                      </span>
                    </td>
                    <td className="py-2.5 px-2">
                      {best ? (
                        <OutcomeLabel outcome={best.outcome} />
                      ) : (
                        <span className="text-xs text-zinc-400">
                          Not attempted
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pl-2 text-right font-mono tabular-nums text-zinc-300">
                      {attempts}
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectExercise(exercise.id);
                          document
                            .getElementById("tutor-workspace")
                            ?.scrollIntoView({ behavior: "smooth" });
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#39FF14] hover:text-[#7DFF66] whitespace-nowrap cursor-pointer"
                      >
                        <span>Practice</span>
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-7 p-6 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <h3 className="text-sm font-semibold text-zinc-100">
              Recent run history
            </h3>
            {history.length > 0 && (
              <div
                className="inline-flex flex-wrap items-center gap-1 p-1 bg-black border border-[#1E331E] rounded-lg"
                role="group"
                aria-label="Filter run history by outcome"
              >
                {(
                  [
                    { id: "all", label: "All" },
                    {
                      id: "Demonstrated Understanding",
                      label: "Demonstrated"
                    },
                    { id: "Developing", label: "Developing" },
                    { id: "Getting Started", label: "Getting Started" }
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    aria-pressed={filter === tab.id}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      filter === tab.id
                        ? "bg-[#39FF14] text-black font-semibold"
                        : "text-zinc-300 hover:text-zinc-50"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {history.length === 0 ? (
            <div className="py-8 text-center border border-dashed border-[#243B24] rounded-lg px-4">
              <p className="text-sm font-medium text-zinc-200">
                No completed runs recorded yet.
              </p>
              <p className="mt-1 text-xs text-zinc-400 max-w-md mx-auto">
                Finish a guided run in the tutor workspace above to track your
                turns, hints used, and mastery level here.
              </p>
              <a
                href="#tutor-workspace"
                className="mt-4 inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-lg bg-[#39FF14] hover:bg-[#5CFF3B] text-black text-xs font-semibold transition-colors whitespace-nowrap"
              >
                Go to Tutor Workspace
              </a>
            </div>
          ) : filteredHistory.length === 0 ? (
            <div className="py-8 text-center border border-dashed border-[#243B24] rounded-lg px-4">
              <p className="text-sm text-zinc-300">
                No runs match the selected filter.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[280px] overflow-y-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#192919] text-xs text-zinc-400">
                    <th className="py-2 pr-3 font-medium">Exercise</th>
                    <th className="py-2 px-2 font-medium">Outcome</th>
                    <th className="py-2 px-2 text-right font-medium">Turns</th>
                    <th className="py-2 px-2 text-right font-medium">Hints</th>
                    <th className="py-2 pl-2 text-right font-medium">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#152215]">
                  {filteredHistory.map((item) => (
                    <tr key={item.id} className="hover:bg-[#0D160D]">
                      <td className="py-2.5 pr-3 font-medium text-zinc-100">
                        {item.exerciseTitle}
                      </td>
                      <td className="py-2.5 px-2">
                        <OutcomeLabel outcome={item.outcome} />
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-zinc-300">
                        {item.turnsUsed}/3
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-zinc-300">
                        {item.hintsUsed}/2
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono tabular-nums text-xs text-zinc-400">
                        {formatCompletedTime(item.completedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
