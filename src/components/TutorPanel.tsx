import { useEffect, useRef, type FormEvent, type KeyboardEvent } from "react";
import { motion } from "motion/react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass
} from "lucide-react";
import type { ConceptCard } from "../concept.ts";
import type { AssessmentSummary, PublicRunState } from "../state-machine.ts";
import { SolutionTraceDiagram } from "./BinarySearchDiagrams.tsx";

export interface ChatMessage {
  id: string;
  who: "tutor" | "learner";
  text: string;
  moveLabel?: string;
  isSolution?: boolean;
}

interface TutorPanelProps {
  concept: ConceptCard;
  messages: ChatMessage[];
  state: PublicRunState;
  answer: string;
  onAnswerChange: (value: string) => void;
  onSubmit: (showSolution?: boolean) => void;
  onStartNewRun: () => void;
  onNextExercise?: () => void;
  nextExerciseTitle?: string;
  busy: boolean;
  initializing: boolean;
  fallbackBanner: boolean;
  summary: AssessmentSummary | null;
}

function SolutionBlock({ concept }: { concept: ConceptCard }) {
  return (
    <div className="mt-2 space-y-3">
      <p className="text-sm font-semibold text-zinc-100">Reference solution</p>
      <div className="overflow-x-auto border border-[#1B2E1B] rounded-lg bg-black">
        <table className="w-full text-left text-xs sm:text-sm border-collapse">
          <thead>
            <tr className="border-b border-[#192919] bg-[#0B120B] text-zinc-300">
              <th className="py-2 px-3 font-semibold">Iter</th>
              <th className="py-2 px-3 font-semibold">Low</th>
              <th className="py-2 px-3 font-semibold">High</th>
              <th className="py-2 px-3 font-semibold">Mid</th>
              <th className="py-2 px-3 font-semibold">arr[mid]</th>
              <th className="py-2 px-3 font-semibold">Decision</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#152215] font-mono tabular-nums text-zinc-200">
            {concept.referenceRows.map((row) => (
              <tr key={row[0]}>
                <td className="py-2 px-3">{row[0]}</td>
                <td className="py-2 px-3">{row[1]}</td>
                <td className="py-2 px-3">{row[2]}</td>
                <td className="py-2 px-3 font-semibold text-[#39FF14]">
                  {row[3]}
                </td>
                <td className="py-2 px-3">{row[4]}</td>
                <td className="py-2 px-3 font-sans text-zinc-300">{row[5]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div>
        <p className="text-xs font-semibold text-[#39FF14] mb-2">
          Step-by-step range diagram
        </p>
        <SolutionTraceDiagram concept={concept} />
      </div>
      <p className="text-sm text-zinc-200 leading-relaxed">{concept.final}</p>
    </div>
  );
}

function SummaryLevel({ label }: { label: AssessmentSummary["label"] }) {
  if (label === "Demonstrated Understanding") {
    return (
      <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#39FF14]">
        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </div>
    );
  }
  if (label === "Developing") {
    return (
      <div className="inline-flex items-center gap-2 text-sm font-semibold text-sky-400">
        <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </div>
    );
  }
  return (
    <div className="inline-flex items-center gap-2 text-sm font-semibold text-amber-300">
      <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function TutorPanel({
  concept,
  messages,
  state,
  answer,
  onAnswerChange,
  onSubmit,
  onStartNewRun,
  onNextExercise,
  nextExerciseTitle,
  busy,
  initializing,
  fallbackBanner,
  summary
}: TutorPanelProps) {
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [messages.length]);

  useEffect(() => {
    if (!busy && !state.runEnded && !initializing) {
      textareaRef.current?.focus();
    }
  }, [busy, state.runEnded, initializing, concept.id]);

  function handleFormSubmit(event: FormEvent) {
    event.preventDefault();
    onSubmit(false);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      if (
        !state.runEnded &&
        !busy &&
        !initializing &&
        answer.trim().length > 0
      ) {
        onSubmit(false);
      }
    }
  }

  return (
    <section
      id="tutor-workspace"
      aria-labelledby="tutor-heading"
      className="bg-[#070B07] border border-[#1B2E1B] rounded-xl p-6 sm:p-7 overflow-hidden"
    >
      <div className="pb-4 border-b border-[#192919]">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2
            id="tutor-heading"
            className="text-xl font-bold tracking-tight text-zinc-50"
          >
            Your tutor
          </h2>
          <p
            className="text-sm text-zinc-400 font-mono tabular-nums whitespace-nowrap shrink-0"
            aria-live="polite"
          >
            Turn {state.turnCount}/3 · Hints {state.hintCount}/2
          </p>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-1.5" aria-hidden="true">
          {[1, 2, 3].map((step) => (
            <div
              key={step}
              className={`h-1 transition-colors ${
                state.turnCount >= step ? "bg-[#39FF14]" : "bg-[#152215]"
              }`}
            />
          ))}
        </div>
      </div>

      {fallbackBanner && (
        <div
          role="status"
          className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-500/40 bg-amber-950/30 px-3.5 py-2.5 text-sm text-amber-200"
        >
          <AlertTriangle
            className="w-4 h-4 mt-0.5 shrink-0 text-amber-400"
            aria-hidden="true"
          />
          <span>
            Fallback mode (AI unavailable). Responses are rule-based.
          </span>
        </div>
      )}

      <div
        className="mt-2 min-h-[210px] max-h-[430px] overflow-y-auto divide-y divide-[#152215] border-b border-[#192919]"
        aria-live="polite"
        aria-relevant="additions text"
      >
        {messages.map((msg) => (
          <motion.article
            key={msg.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className={`py-4 ${
              msg.who === "learner"
                ? "bg-[#0C120C] -mx-6 sm:-mx-7 px-6 sm:px-7"
                : ""
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-semibold">
              <span
                className={
                  msg.who === "tutor" ? "text-[#39FF14]" : "text-zinc-400"
                }
              >
                {msg.who === "tutor" ? "Tutor" : "You"}
              </span>
              {msg.moveLabel && (
                <>
                  <span className="text-zinc-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-medium text-zinc-400">
                    {msg.moveLabel}
                  </span>
                </>
              )}
            </div>
            {msg.isSolution || msg.text === concept.solutionText ? (
              <SolutionBlock concept={concept} />
            ) : (
              <p className="mt-1.5 text-[15px] text-zinc-100 leading-relaxed max-w-[65ch] whitespace-pre-wrap break-words">
                {msg.text}
              </p>
            )}
          </motion.article>
        ))}
        {busy && (
          <div className="py-3 text-xs font-medium text-zinc-400">
            Reviewing your explanation…
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      <form onSubmit={handleFormSubmit} className="mt-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <label
            htmlFor="answer"
            className="block text-sm font-semibold text-zinc-100"
          >
            Your thinking
          </label>
          <div className="flex items-center gap-3 text-xs text-zinc-400">
            <span className="hidden sm:inline">⌘↵ / Ctrl↵ to submit</span>
            <span aria-hidden="true" className="hidden sm:inline text-zinc-700">
              ·
            </span>
            <span className="font-mono tabular-nums">
              {answer.length}/1500
            </span>
          </div>
        </div>
        <textarea
          ref={textareaRef}
          id="answer"
          maxLength={1500}
          rows={4}
          required
          disabled={state.runEnded || initializing}
          value={answer}
          onChange={(e) => onAnswerChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Short format: mids ..., compare arr[mid] with target to update low/high, outcome (found at index ... or not found), ... mids inspected"
          className="mt-2 w-full rounded-lg border border-[#243B24] bg-black px-3.5 py-2.5 text-[15px] text-zinc-100 placeholder:text-zinc-500 disabled:bg-zinc-950 disabled:text-zinc-500 resize-y leading-relaxed"
        />
        <div className="mt-3.5 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={state.runEnded || busy || initializing}
            className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-lg bg-[#39FF14] hover:bg-[#5CFF3B] text-black text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
          >
            Submit
          </button>
          <button
            type="button"
            onClick={() => onSubmit(true)}
            disabled={state.runEnded || busy || initializing}
            className="inline-flex items-center justify-center min-h-[44px] px-4 py-2.5 rounded-lg bg-[#0D150D] hover:bg-[#142214] text-zinc-100 border border-[#243B24] text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
          >
            Show Solution
          </button>
          <button
            type="button"
            disabled={state.runEnded || busy || initializing}
            onClick={() => {
              onAnswerChange(
                "mids: ... | comparisons & updates (low/high): ... | outcome: ... | inspected: ... mids"
              );
              textareaRef.current?.focus();
            }}
            className="inline-flex items-center justify-center min-h-[44px] px-3.5 py-2.5 rounded-lg bg-black hover:bg-[#101C10] text-zinc-300 hover:text-[#39FF14] border border-[#1E331E] text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
          >
            Short template
          </button>
        </div>
      </form>

      {summary && (
        <motion.section
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          aria-live="polite"
          className="mt-6 border-t border-[#192919] bg-[#0C120C] -mx-6 sm:-mx-7 -mb-6 sm:-mb-7 px-6 sm:px-7 py-6 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-zinc-50">Run summary</h3>
            <SummaryLevel label={summary.label} />
          </div>
          <p className="text-sm text-zinc-300 leading-relaxed max-w-[65ch]">
            {summary.reason}
          </p>
          <div className="pt-2 border-t border-[#192919]">
            <strong className="block text-xs font-semibold text-zinc-400">
              Next step
            </strong>
            <p className="mt-1 text-sm text-zinc-200">{summary.nextStep}</p>
          </div>
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onStartNewRun}
              className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-lg bg-[#39FF14] hover:bg-[#5CFF3B] text-black text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Start New Run
            </button>
            {onNextExercise && nextExerciseTitle && (
              <button
                type="button"
                onClick={onNextExercise}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-lg bg-[#0D150D] hover:bg-[#142214] text-zinc-100 border border-[#243B24] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Next: {nextExerciseTitle}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            )}
          </div>
        </motion.section>
      )}
    </section>
  );
}
