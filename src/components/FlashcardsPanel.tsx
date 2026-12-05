import { useState } from "react";
import { motion } from "motion/react";
import { ArrowLeft, ArrowRight, Eye, RotateCcw } from "lucide-react";

interface FlashcardItem {
  id: number;
  topic: string;
  question: string;
  solution: string;
  keyFormula: string;
}

const FLASHCARDS: readonly FlashcardItem[] = [
  {
    id: 1,
    topic: "Precondition",
    question:
      "What must be true about an array before you can run binary search on it, and why?",
    solution:
      "The array must be sorted in ascending (or known monotonic) order. If it is unsorted, comparing arr[mid] with the target cannot tell you which half is safe to discard.",
    keyFormula: "Sorted order required · arr[0] <= arr[1] <= ... <= arr[n-1]"
  },
  {
    id: 2,
    topic: "Middle Index",
    question:
      "Given low = 0 and high = 8 on a 9-element array, what is the first mid index and why is floor used?",
    solution:
      "mid = Math.floor((0 + 8) / 2) = 4. Using floor guarantees a valid integer 0-based array index whenever (low + high) is odd.",
    keyFormula: "mid = Math.floor((low + high) / 2)"
  },
  {
    id: 3,
    topic: "Boundary Update",
    question:
      "When arr[mid] is smaller than the target (arr[mid] < target), how should low or high update?",
    solution:
      "Update low = mid + 1 while keeping high unchanged. Since arr[mid] and all indices to its left are smaller than the target, that entire left half is discarded.",
    keyFormula: "If arr[mid] < target → low = mid + 1"
  },
  {
    id: 4,
    topic: "Termination",
    question:
      "How does iterative binary search detect that a target value is absent from the array?",
    solution:
      "The loop runs while low <= high. Once low becomes greater than high (low > high), the remaining search range is empty and the target is not present.",
    keyFormula: "Repeat while low <= high · Stop when low > high"
  },
  {
    id: 5,
    topic: "Complexity",
    question:
      "Why does iterative binary search run in O(log n) time and O(1) space?",
    solution:
      "Each comparison halves the remaining search window (n → n/2 → n/4 ...), taking at most floor(log2 n) + 1 checks while reusing only fixed index variables.",
    keyFormula: "Time: O(log n) · Space: O(1)"
  }
];

export function FlashcardsPanel() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const card = FLASHCARDS[activeIndex];

  function selectCard(idx: number) {
    setFlipped(false);
    setActiveIndex(idx);
  }

  function handlePrev() {
    setFlipped(false);
    setActiveIndex((prev) => (prev - 1 + FLASHCARDS.length) % FLASHCARDS.length);
  }

  function handleNext() {
    setFlipped(false);
    setActiveIndex((prev) => (prev + 1) % FLASHCARDS.length);
  }

  return (
    <section
      id="flashcards"
      aria-labelledby="flashcards-heading"
      className="bg-[#070B07] border border-[#1B2E1B] rounded-xl p-6 sm:p-7"
    >
      <div className="pb-4 border-b border-[#192919] flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2
            id="flashcards-heading"
            className="text-xl font-bold tracking-tight text-zinc-50"
          >
            Concept flashcards
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            Review 5 core binary-search questions. Click Show Solution to flip a
            card, then flip Back to test yourself again.
          </p>
        </div>
        <span className="text-sm font-mono tabular-nums text-zinc-300 whitespace-nowrap shrink-0">
          Question {activeIndex + 1} / {FLASHCARDS.length}
        </span>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 p-1 bg-black border border-[#1E331E] rounded-lg"
          role="group"
          aria-label="Select flashcard question"
        >
          {FLASHCARDS.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => selectCard(idx)}
              aria-pressed={activeIndex === idx}
              className={`px-3 py-1.5 min-h-[34px] text-xs font-mono font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeIndex === idx
                  ? "bg-[#39FF14] text-black"
                  : "text-zinc-300 hover:text-zinc-50"
              }`}
            >
              Q{item.id}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrev}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-semibold text-zinc-200 bg-black hover:bg-[#101C10] border border-[#1E331E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Previous
          </button>
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-semibold text-zinc-200 bg-black hover:bg-[#101C10] border border-[#1E331E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Next
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="sr-only" aria-live="polite">
        {flipped
          ? `Showing solution for Question ${card.id}: ${card.solution}`
          : `Showing Question ${card.id}: ${card.question}`}
      </div>

      <div className="mt-5" style={{ perspective: "1200px" }}>
        <motion.div
          key={card.id}
          animate={{ rotateY: flipped ? 180 : 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          style={{ transformStyle: "preserve-3d" }}
          className="relative min-h-[230px] w-full"
        >
          {/* Front Face: Question */}
          <div
            aria-hidden={flipped}
            style={{ backfaceVisibility: "hidden" }}
            className="absolute inset-0 flex flex-col justify-between rounded-xl border border-[#223B22] bg-[#0C120C] p-6"
          >
            <div>
              <div className="flex items-center justify-between gap-3 text-xs font-mono text-zinc-400">
                <span className="text-[#39FF14] font-semibold">
                  Question {card.id} · {card.topic}
                </span>
                <span>Front</span>
              </div>
              <p className="mt-4 text-lg sm:text-xl font-semibold text-zinc-50 leading-snug max-w-[65ch]">
                {card.question}
              </p>
            </div>

            <div className="pt-4 border-t border-[#192919] flex items-center justify-between gap-3">
              <span className="text-xs text-zinc-400">
                Think through your answer before flipping.
              </span>
              <button
                type="button"
                onClick={() => setFlipped(true)}
                tabIndex={flipped ? -1 : 0}
                className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-lg bg-[#39FF14] hover:bg-[#5CFF3B] text-black text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
                Show Solution
              </button>
            </div>
          </div>

          {/* Back Face: Solution */}
          <div
            aria-hidden={!flipped}
            style={{
              backfaceVisibility: "hidden",
              transform: "rotateY(180deg)"
            }}
            className="absolute inset-0 flex flex-col justify-between rounded-xl border border-[#39FF14]/60 bg-[#0A1809] p-6"
          >
            <div>
              <div className="flex items-center justify-between gap-3 text-xs font-mono text-zinc-400">
                <span className="text-[#39FF14] font-semibold">
                  Solution · Question {card.id}
                </span>
                <span>Back</span>
              </div>
              <p className="mt-3 text-sm sm:text-base text-zinc-100 leading-relaxed max-w-[68ch]">
                {card.solution}
              </p>
              <p className="mt-3 text-xs font-mono text-[#39FF14] bg-black border border-[#1E331E] rounded-md px-3 py-2 inline-block">
                {card.keyFormula}
              </p>
            </div>

            <div className="pt-4 border-t border-[#192919] flex items-center justify-between gap-3">
              <span className="text-xs text-zinc-400">
                Flip back or advance to the next question.
              </span>
              <button
                type="button"
                onClick={() => setFlipped(false)}
                tabIndex={flipped ? 0 : -1}
                className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-lg bg-[#0D150D] hover:bg-[#142214] text-zinc-100 border border-[#243B24] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                Back
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
