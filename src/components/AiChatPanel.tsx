import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent
} from "react";
import { motion } from "motion/react";
import { AlertCircle, RotateCcw, Send } from "lucide-react";
import {
  BoundaryDiagram,
  FlowchartDiagram,
  HalvingDiagram,
  detectConceptualDiagramKind,
  type ConceptualDiagramKind
} from "./BinarySearchDiagrams.tsx";

interface AiMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  diagram?: ConceptualDiagramKind;
}

const STARTER_QUESTIONS = [
  "Why is binary search O(log n)?",
  "What happens if the array is not sorted?",
  "How do duplicates affect binary search?",
  "Why use low + Math.floor((high - low) / 2)?"
] as const;

export function AiChatPanel() {
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [messages.length]);

  async function sendMessage(rawText: string) {
    const trimmed = rawText.trim();
    if (!trimmed || loading) return;

    setErrorMsg(null);
    const userMsg: AiMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setDraft("");
    setLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          history: messages.slice(-10).map((m) => ({
            role: m.role,
            text: m.text
          }))
        })
      });
      const data = (await response.json()) as { reply?: string; error?: string };
      if (!response.ok || !data.reply) {
        throw new Error(data.error || "Unable to get a response.");
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: data.reply!,
          diagram: detectConceptualDiagramKind(`${trimmed} ${data.reply}`)
        }
      ]);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "AI chat request failed."
      );
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void sendMessage(draft);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      void sendMessage(draft);
    }
  }

  return (
    <section
      id="ai-chat"
      aria-labelledby="ai-chat-heading"
      className="bg-[#070B07] border border-[#1B2E1B] rounded-xl p-6 sm:p-7"
    >
      <div className="pb-4 border-b border-[#192919] flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2
            id="ai-chat-heading"
            className="text-xl font-bold tracking-tight text-zinc-50"
          >
            AI concept chat
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            Ask conceptual questions about binary search, time complexity,
            invariants, or edge cases without affecting your tutor run.
          </p>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setMessages([]);
              setErrorMsg(null);
            }}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:text-zinc-50 bg-black hover:bg-[#101C10] border border-[#1E331E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Clear chat
          </button>
        )}
      </div>

      <div className="pt-4">
        <div className="flex flex-wrap gap-2 mb-4">
          {STARTER_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={loading}
              onClick={() => void sendMessage(q)}
              className="px-3 py-1.5 text-xs font-medium text-zinc-200 bg-black hover:bg-[#0D1A0D] border border-[#1E331E] hover:border-[#39FF14]/60 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>

        <div
          className="min-h-[180px] max-h-[380px] overflow-y-auto divide-y divide-[#152215] border-y border-[#192919]"
          aria-live="polite"
          aria-relevant="additions text"
        >
          {messages.length === 0 ? (
            <div className="py-10 text-center text-sm text-zinc-400">
              Ask a question below or pick a starter topic above to explore
              binary-search concepts.
            </div>
          ) : (
            messages.map((msg) => (
              <motion.article
                key={msg.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className={`py-4 ${
                  msg.role === "user"
                    ? "bg-[#0C120C] -mx-6 sm:-mx-7 px-6 sm:px-7"
                    : ""
                }`}
              >
                <span
                  className={`block text-xs font-semibold ${
                    msg.role === "assistant" ? "text-[#39FF14]" : "text-zinc-400"
                  }`}
                >
                  {msg.role === "assistant" ? "AI Assistant" : "You"}
                </span>
                <p className="mt-1.5 text-[15px] text-zinc-100 leading-relaxed max-w-[75ch] whitespace-pre-wrap break-words">
                  {msg.text}
                </p>
                {msg.role === "assistant" && msg.diagram && (
                  <div className="mt-3">
                    <p className="text-xs font-semibold text-[#39FF14] mb-1.5">
                      Visual explanation diagram
                    </p>
                    {msg.diagram === "halving" && <HalvingDiagram />}
                    {msg.diagram === "boundaries" && <BoundaryDiagram />}
                    {msg.diagram === "flowchart" && (
                      <FlowchartDiagram compact />
                    )}
                  </div>
                )}
              </motion.article>
            ))
          )}
          {loading && (
            <div className="py-3 text-xs font-medium text-zinc-400">
              Thinking…
            </div>
          )}
          <div ref={endRef} />
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-lg border border-rose-500/40 bg-rose-950/30 px-3.5 py-2.5 text-sm text-rose-200"
          >
            <AlertCircle
              className="w-4 h-4 mt-0.5 shrink-0 text-rose-400"
              aria-hidden="true"
            />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <label
              htmlFor="ai-chat-input"
              className="block text-sm font-semibold text-zinc-100"
            >
              Ask a concept question
            </label>
            <div className="flex items-center gap-3 text-xs text-zinc-400">
              <span className="hidden sm:inline">⌘↵ / Ctrl↵ to send</span>
              <span
                aria-hidden="true"
                className="hidden sm:inline text-zinc-700"
              >
                ·
              </span>
              <span className="font-mono tabular-nums">
                {draft.length}/1500
              </span>
            </div>
          </div>
          <div className="mt-2 flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
            <textarea
              id="ai-chat-input"
              maxLength={1500}
              rows={2}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={loading}
              placeholder="e.g., Why does binary search require a sorted array?"
              className="flex-1 rounded-lg border border-[#243B24] bg-black px-3.5 py-2.5 text-[15px] text-zinc-100 placeholder:text-zinc-500 disabled:bg-zinc-950 disabled:text-zinc-500 resize-y leading-relaxed"
            />
            <button
              type="submit"
              disabled={loading || draft.trim().length === 0}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-[#39FF14] hover:bg-[#5CFF3B] text-black text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Send</span>
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
