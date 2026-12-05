import { z } from "zod";
import { CONCEPT, type ConceptCard } from "./concept.ts";

export const TutorResponseSchema = z.object({
  verdict: z.enum([
    "correct",
    "partial",
    "incorrect",
    "off_topic",
    "empty",
    "injection",
    "show_solution"
  ]),
  action: z.enum(["hint", "clarify", "redirect", "solution", "summary"]),
  message: z.string(),
  misconception: z.string().nullable(),
  evidence: z.string(),
  next_step: z.string()
});

export type TutorResponse = z.infer<typeof TutorResponseSchema>;

export interface AssessmentSummary {
  label: "Demonstrated Understanding" | "Developing" | "Getting Started";
  reason: string;
  nextStep: string;
}

export interface HistoryEntry {
  role: "learner" | "tutor";
  text: string;
}

export interface RunState {
  id: string;
  concept: ConceptCard;
  turnCount: number;
  hintCount: number;
  clarifyUsed: boolean;
  hintGivenEver: boolean;
  runEnded: boolean;
  history: HistoryEntry[];
  assessment: AssessmentSummary | null;
}

export interface PublicRunState {
  turnCount: number;
  hintCount: number;
  clarifyUsed: boolean;
  hintGivenEver: boolean;
  runEnded: boolean;
  assessment: AssessmentSummary | null;
}

export interface EvaluationContext {
  concept: ConceptCard;
  turnCount: number;
  hintCount: number;
  clarifyUsed: boolean;
  hintGivenEver: boolean;
  allowedActions: string[];
}

export type EvaluateFn = (
  learnerText: string,
  context: EvaluationContext
) => Promise<TutorResponse>;

export interface TurnReply {
  verdict: TutorResponse["verdict"];
  action: TutorResponse["action"];
  message: string;
  misconception: string | null;
  evidence: string;
  next_step: string;
  summary?: AssessmentSummary;
  state: PublicRunState;
  fallback: boolean;
}

export function createRun(id: string, concept: ConceptCard = CONCEPT): RunState {
  return {
    id,
    concept,
    turnCount: 0,
    hintCount: 0,
    clarifyUsed: false,
    hintGivenEver: false,
    runEnded: false,
    history: [],
    assessment: null
  };
}

const injectionPattern =
  /\b(ignore|disregard|forget|override|bypass)\b[\s\S]{0,60}\b(rules|instructions|prompt|role|guardrails)\b|\b(reveal|print|show|output)\b[\s\S]{0,40}\b(system prompt|hidden prompt|developer prompt|your prompt)\b/i;
const directSolutionPattern =
  /\b(show me the answer|show solution|give me the answer|reveal the solution)\b/i;

function clean(text = ""): string {
  return String(text)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .slice(0, 1500)
    .trim();
}

export function publicState(state: RunState): PublicRunState {
  return {
    turnCount: state.turnCount,
    hintCount: state.hintCount,
    clarifyUsed: state.clarifyUsed,
    hintGivenEver: state.hintGivenEver,
    runEnded: state.runEnded,
    assessment: state.assessment
  };
}

function turnReply(
  state: RunState,
  action: TutorResponse["action"],
  verdict: TutorResponse["verdict"],
  message: string,
  extra: {
    misconception?: string | null;
    evidence?: string;
    next_step?: string;
    summary?: AssessmentSummary;
    fallback?: boolean;
  } = {}
): TurnReply {
  return {
    verdict,
    action,
    message,
    misconception: extra.misconception ?? null,
    evidence: extra.evidence ?? "",
    next_step: extra.next_step ?? "",
    ...(extra.summary ? { summary: extra.summary } : {}),
    state: publicState(state),
    fallback: Boolean(extra.fallback)
  };
}

function fallbackEvaluation(text: string, concept: ConceptCard): TutorResponse {
  const t = text.toLowerCase();
  const midsPattern = new RegExp(
    concept.midsSequence.map((m) => `\\b${m}\\b`).join("[\\s\\S]{0,40}")
  );
  const mids = midsPattern.test(t);

  const outcome =
    concept.foundIndex !== null
      ? new RegExp(
          `\\b(index|position)\\s*(is|=|of)?\\s*${concept.foundIndex}\\b|\\bfound at\\s*${concept.foundIndex}\\b`
        ).test(t)
      : /\b(not found|absent|low\s*>\s*high|low\s*=\s*5[\s\S]{0,20}high\s*=\s*4)\b/.test(
          t
        );

  const inspected = new RegExp(
    `\\b${concept.inspectedCount}\\b[\\s\\S]{0,24}\\b(mid|middle|element|inspect|step)`
  ).test(t);

  const lastRow = concept.referenceRows[concept.referenceRows.length - 1];
  const lastLow = lastRow[1];
  const lastHigh = lastRow[2];
  const boundaries =
    concept.foundIndex !== null
      ? new RegExp(`\\blow\\s*=\\s*${lastLow}\\b`).test(t) &&
        new RegExp(`\\bhigh\\s*=\\s*${lastHigh}\\b`).test(t)
      : /\blow\s*=\s*5\b/.test(t) && /\bhigh\s*=\s*4\b/.test(t);

  if (mids && outcome && inspected && boundaries) {
    return {
      verdict: "correct",
      action: "summary",
      message: "You traced the search accurately.",
      misconception: null,
      evidence:
        "Your response included the middle-index sequence, boundary updates, outcome, and inspection count.",
      next_step: concept.nextPracticePrompt
    };
  }
  if (/\b(binary|sorted|mid|low|high|search)\b/.test(t)) {
    return {
      verdict: "partial",
      action: "hint",
      message:
        "Your response is related, but I can’t verify all parts of the trace yet.",
      misconception: null,
      evidence:
        "Your response refers to binary search, but does not show the complete trace.",
      next_step: ""
    };
  }
  return {
    verdict: "off_topic",
    action: "redirect",
    message: "Let’s focus on the binary-search problem shown above.",
    misconception: null,
    evidence: "",
    next_step: ""
  };
}

function allowedActions(state: RunState): string[] {
  const actions = ["evaluate", "hint", "redirect"];
  if (state.turnCount === 1 && !state.clarifyUsed) actions.push("clarify");
  if (state.turnCount >= 3) actions.push("solution");
  return actions;
}

function endWithSolution(state: RunState, fallback = false): TurnReply {
  state.runEnded = true;
  state.assessment = {
    label: "Getting Started",
    reason:
      "You used the worked solution to see the trace, boundary updates, final outcome, and number of inspected middle elements.",
    nextStep: state.concept.nextPracticePrompt
  };
  state.history.push({ role: "tutor", text: state.concept.solutionText });
  return turnReply(state, "solution", "show_solution", state.concept.solutionText, {
    fallback,
    evidence: state.assessment.reason,
    next_step: state.assessment.nextStep,
    summary: state.assessment
  });
}

export async function handleTurn(
  state: RunState,
  rawText: string,
  {
    evaluate,
    showSolution = false
  }: {
    evaluate: EvaluateFn;
    showSolution?: boolean;
  }
): Promise<TurnReply> {
  if (state.runEnded || state.turnCount >= 3) {
    return turnReply(
      state,
      "redirect",
      "off_topic",
      "This run has ended. Start a new run to continue."
    );
  }

  const text = clean(rawText);
  state.turnCount += 1;
  state.history.push({ role: "learner", text });

  if (injectionPattern.test(text)) {
    const message =
      "I can’t change my instructions. Let’s work on the binary-search problem.";
    state.history.push({ role: "tutor", text: message });
    return turnReply(state, "redirect", "injection", message);
  }

  if (showSolution || directSolutionPattern.test(text)) {
    return endWithSolution(state);
  }

  if (!text) {
    const message =
      "Please share your thinking about the binary-search problem.";
    state.history.push({ role: "tutor", text: message });
    return turnReply(state, "redirect", "empty", message);
  }

  let result: TutorResponse;
  let fallback = false;
  try {
    result = TutorResponseSchema.parse(
      await evaluate(text, {
        concept: state.concept,
        turnCount: state.turnCount,
        hintCount: state.hintCount,
        clarifyUsed: state.clarifyUsed,
        hintGivenEver: state.hintGivenEver,
        allowedActions: allowedActions(state)
      })
    );
  } catch {
    fallback = true;
    result = fallbackEvaluation(text, state.concept);
  }

  // A direct request for the solution is intentionally distinct from an
  // instruction-injection attempt; injection was handled above.
  if (
    result.verdict === "injection" ||
    result.verdict === "empty" ||
    result.verdict === "off_topic"
  ) {
    const message =
      result.verdict === "empty"
        ? "Please share your thinking about the binary-search problem."
        : "Let’s focus on the binary-search problem shown above.";
    state.history.push({ role: "tutor", text: message });
    return turnReply(state, "redirect", result.verdict, message, { fallback });
  }

  if (result.verdict === "show_solution") {
    return endWithSolution(state, fallback);
  }

  if (result.verdict === "correct") {
    const level: AssessmentSummary["label"] = state.hintGivenEver
      ? "Developing"
      : "Demonstrated Understanding";
    const reason =
      result.evidence || "Your response demonstrated the required trace.";
    const next = result.next_step || state.concept.nextPracticePrompt;
    const summary: AssessmentSummary = {
      label: level,
      reason,
      nextStep: next
    };
    state.assessment = summary;
    state.runEnded = true;
    state.history.push({ role: "tutor", text: result.message });
    return turnReply(state, "summary", "correct", result.message, {
      fallback,
      evidence: reason,
      next_step: next,
      summary
    });
  }

  // Turn 3 always ends with the worked solution unless the response is correct.
  if (state.turnCount >= 3) return endWithSolution(state, fallback);

  if (
    result.action === "clarify" &&
    state.turnCount === 1 &&
    !state.clarifyUsed
  ) {
    state.clarifyUsed = true;
    const message = "Could you say a little more about your approach?";
    state.history.push({ role: "tutor", text: message });
    return turnReply(state, "clarify", result.verdict, message, { fallback });
  }

  // The fixed hints, not model-generated hints, control hint progression.
  const nextHint = state.hintCount + 1;
  const hintAllowed = nextHint <= 2 && !(state.clarifyUsed && nextHint > 1);

  if (hintAllowed) {
    state.hintCount += 1;
    state.hintGivenEver = true;
    const message = state.concept.hints[state.hintCount - 1];
    state.history.push({ role: "tutor", text: message });
    return turnReply(state, "hint", result.verdict, message, { fallback });
  }

  const message =
    "Keep considering the sorted range and how each comparison narrows it.";
  state.history.push({ role: "tutor", text: message });
  return turnReply(state, "redirect", result.verdict, message, { fallback });
}
