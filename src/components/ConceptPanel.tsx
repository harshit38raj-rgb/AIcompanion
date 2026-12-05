import { useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  ClipboardPlus,
  Code2,
  Plus,
  RotateCcw
} from "lucide-react";
import type { ConceptCard } from "../concept.ts";

interface ConceptPanelProps {
  concept: ConceptCard;
  runEnded: boolean;
  onAppendDraft?: (text: string) => void;
}

type MarkerKind = "low" | "mid" | "high";

interface LoggedStep {
  iter: number;
  low: number | null;
  high: number | null;
  mid: number | null;
  value: number | null;
}

export function ConceptPanel({
  concept,
  runEnded,
  onAppendDraft
}: ConceptPanelProps) {
  const [activeTool, setActiveTool] = useState<MarkerKind>("mid");
  const [markers, setMarkers] = useState<{
    low: number | null;
    mid: number | null;
    high: number | null;
  }>({ low: null, mid: null, high: null });
  const [stepLog, setStepLog] = useState<LoggedStep[]>([]);
  const [notesOpen, setNotesOpen] = useState(false);
  const [pseudocodeOpen, setPseudocodeOpen] = useState(false);
  const [traceStepIndex, setTraceStepIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!runEnded) {
      setTraceStepIndex(null);
    }
  }, [runEnded]);

  useEffect(() => {
    setMarkers({ low: null, mid: null, high: null });
    setStepLog([]);
    setTraceStepIndex(null);
  }, [concept.id]);

  const referenceSteps = concept.referenceRows.map((row) => ({
    iter: Number(row[0]),
    low: Number(row[1]),
    high: Number(row[2]),
    mid: Number(row[3]),
    value: Number(row[4]),
    decision: row[5]
  }));

  const activeTrace =
    runEnded && traceStepIndex !== null
      ? referenceSteps[traceStepIndex] ?? null
      : null;

  const displayedLow = activeTrace ? activeTrace.low : markers.low;
  const displayedMid = activeTrace ? activeTrace.mid : markers.mid;
  const displayedHigh = activeTrace ? activeTrace.high : markers.high;

  const hasValidWindow =
    displayedLow !== null &&
    displayedHigh !== null &&
    displayedLow <= displayedHigh;

  const computedMid =
    hasValidWindow && displayedLow !== null && displayedHigh !== null
      ? Math.floor((displayedLow + displayedHigh) / 2)
      : null;

  function handleCellClick(index: number) {
    if (activeTrace) return;
    setMarkers((prev) => ({
      ...prev,
      [activeTool]: prev[activeTool] === index ? null : index
    }));
  }

  function clearMarkers() {
    setMarkers({ low: null, mid: null, high: null });
  }

  function handleLogStep() {
    if (
      markers.low === null &&
      markers.mid === null &&
      markers.high === null
    ) {
      return;
    }
    setStepLog((prev) => [
      ...prev,
      {
        iter: prev.length + 1,
        low: markers.low,
        high: markers.high,
        mid: markers.mid,
        value: markers.mid !== null ? concept.array[markers.mid] : null
      }
    ]);
  }

  function handleCopyLogToDraft() {
    if (!onAppendDraft || stepLog.length === 0) return;
    const formatted = stepLog
      .map((s) => {
        const parts = [
          `Step ${s.iter}:`,
          s.low !== null ? `low=${s.low}` : null,
          s.high !== null ? `high=${s.high}` : null,
          s.mid !== null ? `mid=${s.mid}` : null,
          s.value !== null ? `arr[${s.mid}]=${s.value}` : null
        ].filter(Boolean);
        return parts.join(" ");
      })
      .join("\n");
    onAppendDraft(formatted);
  }

  const hasMarkers =
    markers.low !== null || markers.mid !== null || markers.high !== null;

  return (
    <section
      id="concept-card"
      aria-labelledby="problem-heading"
      className="bg-[#070B07] border border-[#1B2E1B] rounded-xl p-6 sm:p-7"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3 pb-4 border-b border-[#192919]">
        <h2
          id="problem-heading"
          className="text-xl font-bold tracking-tight text-zinc-50"
        >
          Concept card
        </h2>
        <span className="text-xs font-medium text-zinc-400 font-mono tabular-nums whitespace-nowrap shrink-0">
          {concept.array.length} elements · 0-based · sorted
        </span>
      </div>

      <dl className="grid grid-cols-2 gap-6 py-4 border-b border-[#192919]">
        <div>
          <dt className="text-xs font-medium text-zinc-400">Target value</dt>
          <dd className="mt-1 text-3xl font-semibold font-mono tabular-nums tracking-tight text-[#39FF14]">
            {concept.target}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-zinc-400">
            Initial search range
          </dt>
          <dd className="mt-2 text-sm sm:text-base font-medium font-mono tabular-nums text-zinc-100">
            low = 0, high = {concept.array.length - 1}
          </dd>
        </div>
      </dl>

      <div id="array-scratchpad" className="pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="text-sm font-semibold text-zinc-100">
            {activeTrace
              ? "Reference trace walkthrough"
              : "Interactive array scratchpad"}
          </h3>
          {!activeTrace && hasMarkers && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleLogStep}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#39FF14] hover:text-[#7DFF66] transition-colors px-2 py-1 rounded-md hover:bg-[#101C10] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Log step
              </button>
              <button
                type="button"
                onClick={clearMarkers}
                className="inline-flex items-center gap-1 text-xs font-medium text-zinc-300 hover:text-zinc-50 transition-colors px-2 py-1 rounded-md hover:bg-[#101C10] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Clear
              </button>
            </div>
          )}
        </div>

        {!activeTrace && (
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <span className="text-xs text-zinc-400">
              Choose a pointer, then click cells to test your trace:
            </span>
            <div
              className="inline-flex items-center gap-1 p-1 bg-black border border-[#1E331E] rounded-lg"
              role="group"
              aria-label="Scratchpad pointer selector"
            >
              {(["low", "mid", "high"] as const).map((tool) => (
                <button
                  key={tool}
                  type="button"
                  onClick={() => setActiveTool(tool)}
                  aria-pressed={activeTool === tool}
                  className={`px-3 py-1.5 min-h-[32px] text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTool === tool
                      ? "bg-[#39FF14] text-black font-semibold"
                      : "text-zinc-300 hover:text-zinc-50"
                  }`}
                >
                  {tool}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="overflow-x-auto pb-1">
          <div className="min-w-[440px]">
            <div
              className="grid grid-cols-9 gap-1.5"
              role="group"
              aria-label="Sorted integer array"
            >
              {concept.array.map((value, index) => {
                const isLow = displayedLow === index;
                const isMid = displayedMid === index;
                const isHigh = displayedHigh === index;
                const inActiveWindow =
                  hasValidWindow &&
                  displayedLow !== null &&
                  displayedHigh !== null
                    ? index >= displayedLow && index <= displayedHigh
                    : true;

                const labels: string[] = [];
                if (isLow) labels.push("L");
                if (isMid) labels.push("M");
                if (isHigh) labels.push("H");

                return (
                  <button
                    key={index}
                    type="button"
                    onClick={() => handleCellClick(index)}
                    disabled={Boolean(activeTrace)}
                    aria-label={`Index ${index}, value ${value}${
                      labels.length ? `, marked ${labels.join(", ")}` : ""
                    }`}
                    className={`flex flex-col items-center justify-between rounded-lg border py-2.5 px-1 min-h-[76px] transition-colors ${
                      isMid
                        ? "bg-[#0D260A] border-[#39FF14] text-[#F4FFF4]"
                        : isLow || isHigh
                        ? "bg-[#111C11] border-[#4ADE80]/70 text-zinc-50"
                        : inActiveWindow
                        ? "bg-[#0C120C] border-[#1F351F] text-zinc-100 hover:border-[#39FF14]/60"
                        : "bg-black border-zinc-800 text-zinc-400"
                    } ${activeTrace ? "cursor-default" : "cursor-pointer"}`}
                  >
                    <span
                      className={`text-[10px] font-mono font-semibold tracking-tight h-3.5 ${
                        isMid ? "text-[#39FF14]" : "text-zinc-300"
                      }`}
                    >
                      {labels.join("·")}
                    </span>
                    <span className="text-base font-mono font-semibold tabular-nums">
                      {value}
                    </span>
                    <span className="text-[10px] font-mono text-zinc-400">
                      val
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-2 pt-2 border-t border-[#182818]">
              <div className="grid grid-cols-9 gap-1.5 text-center font-mono tabular-nums">
                {concept.array.map((_, index) => {
                  const isActiveMid = displayedMid === index;
                  return (
                    <span
                      key={index}
                      className={`text-xs font-semibold ${
                        isActiveMid ? "text-[#39FF14]" : "text-zinc-400"
                      }`}
                    >
                      {index}
                    </span>
                  );
                })}
              </div>
              <p className="mt-1 text-[11px] font-mono text-zinc-400">
                Index (0 to {concept.array.length - 1})
              </p>
            </div>
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-[#192919] flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-zinc-300">
          <span>
            L = {displayedLow ?? "—"} · H = {displayedHigh ?? "—"} · M ={" "}
            {displayedMid ?? "—"}
          </span>
          {!activeTrace && (
            <span className="text-zinc-400">
              {computedMid !== null
                ? `⌊(${displayedLow}+${displayedHigh})/2⌋ = ${computedMid}`
                : displayedMid !== null
                ? `arr[${displayedMid}] = ${concept.array[displayedMid]}`
                : "L = low · M = mid · H = high"}
            </span>
          )}
        </div>

        {stepLog.length > 0 && !activeTrace && (
          <div className="mt-4 pt-4 border-t border-[#192919]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="text-xs font-semibold text-zinc-300">
                Your scratchpad log
              </span>
              <div className="flex items-center gap-2">
                {!runEnded && onAppendDraft && (
                  <button
                    type="button"
                    onClick={handleCopyLogToDraft}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#39FF14] hover:text-[#7DFF66] transition-colors px-2 py-1 rounded-md hover:bg-[#101C10] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ClipboardPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    Insert into thinking
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setStepLog([])}
                  className="text-xs font-medium text-zinc-400 hover:text-zinc-200 px-1.5 py-1 rounded-md cursor-pointer"
                >
                  Reset log
                </button>
              </div>
            </div>
            <div className="overflow-x-auto border border-[#1B2E1B] rounded-lg bg-black">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#192919] bg-[#0B120B] text-zinc-400">
                    <th className="py-1.5 px-2.5 font-medium">Step</th>
                    <th className="py-1.5 px-2.5 font-medium">Low</th>
                    <th className="py-1.5 px-2.5 font-medium">High</th>
                    <th className="py-1.5 px-2.5 font-medium">Mid</th>
                    <th className="py-1.5 px-2.5 font-medium">arr[mid]</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#152215] font-mono tabular-nums text-zinc-200">
                  {stepLog.map((entry) => (
                    <tr key={entry.iter}>
                      <td className="py-1.5 px-2.5">{entry.iter}</td>
                      <td className="py-1.5 px-2.5">{entry.low ?? "—"}</td>
                      <td className="py-1.5 px-2.5">{entry.high ?? "—"}</td>
                      <td className="py-1.5 px-2.5 text-[#39FF14]">
                        {entry.mid ?? "—"}
                      </td>
                      <td className="py-1.5 px-2.5">{entry.value ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {runEnded && (
          <div className="mt-4 pt-4 border-t border-[#192919]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-zinc-300">
                Inspect reference steps
              </span>
              <div className="flex items-center gap-1 p-1 bg-black border border-[#1E331E] rounded-lg">
                {referenceSteps.map((step, idx) => (
                  <button
                    key={step.iter}
                    type="button"
                    onClick={() => setTraceStepIndex(idx)}
                    aria-pressed={traceStepIndex === idx}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      traceStepIndex === idx
                        ? "bg-[#39FF14] text-black font-semibold"
                        : "text-zinc-300 hover:text-zinc-50"
                    }`}
                  >
                    Step {step.iter}
                  </button>
                ))}
                {traceStepIndex !== null && (
                  <button
                    type="button"
                    onClick={() => setTraceStepIndex(null)}
                    className="px-2.5 py-1 text-xs font-medium text-zinc-400 hover:text-zinc-100 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>
            {activeTrace && (
              <p className="mt-3 text-sm text-zinc-200 font-mono tabular-nums">
                Iter {activeTrace.iter}: low={activeTrace.low}, high=
                {activeTrace.high}, mid={activeTrace.mid}, arr[{activeTrace.mid}
                ]={activeTrace.value} —{" "}
                <span className="font-sans text-[#39FF14]">
                  {activeTrace.decision}
                </span>
              </p>
            )}
          </div>
        )}
      </div>

      <div className="mt-5 pt-4 border-t border-[#192919] space-y-3">
        <div className="flex flex-wrap items-center gap-5">
          <button
            type="button"
            onClick={() => setNotesOpen((prev) => !prev)}
            aria-expanded={notesOpen}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-100 hover:text-[#39FF14] transition-colors py-1 cursor-pointer"
          >
            {notesOpen ? (
              <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            Binary-search notes
          </button>

          <button
            type="button"
            onClick={() => setPseudocodeOpen((prev) => !prev)}
            aria-expanded={pseudocodeOpen}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-100 hover:text-[#39FF14] transition-colors py-1 cursor-pointer"
          >
            <Code2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            Iterative pseudocode
          </button>
        </div>

        {notesOpen && (
          <ul className="space-y-2 text-sm text-zinc-300 list-disc pl-5 leading-relaxed">
            <li>
              Start with{" "}
              <code className="text-[#39FF14] bg-black border border-[#1E331E] px-1.5 py-0.5 rounded">
                low=0
              </code>{" "}
              and{" "}
              <code className="text-[#39FF14] bg-black border border-[#1E331E] px-1.5 py-0.5 rounded">
                high=n-1
              </code>
              ;{" "}
              <code className="text-[#39FF14] bg-black border border-[#1E331E] px-1.5 py-0.5 rounded">
                mid=floor((low+high)/2)
              </code>
              .
            </li>
            <li>
              If{" "}
              <code className="text-[#39FF14] bg-black border border-[#1E331E] px-1.5 py-0.5 rounded">
                arr[mid]
              </code>{" "}
              equals the target, it is found.
            </li>
            <li>
              If{" "}
              <code className="text-[#39FF14] bg-black border border-[#1E331E] px-1.5 py-0.5 rounded">
                arr[mid]
              </code>{" "}
              is smaller, set{" "}
              <code className="text-[#39FF14] bg-black border border-[#1E331E] px-1.5 py-0.5 rounded">
                low=mid+1
              </code>
              ; if greater, set{" "}
              <code className="text-[#39FF14] bg-black border border-[#1E331E] px-1.5 py-0.5 rounded">
                high=mid-1
              </code>
              .
            </li>
            <li>
              Repeat while{" "}
              <code className="text-[#39FF14] bg-black border border-[#1E331E] px-1.5 py-0.5 rounded">
                low≤high
              </code>
              . If{" "}
              <code className="text-[#39FF14] bg-black border border-[#1E331E] px-1.5 py-0.5 rounded">
                low&gt;high
              </code>
              , the target is absent.
            </li>
            <li>
              Input must be sorted ascending; indices are 0-based and elements
              are distinct.
            </li>
            <li>
              Each step discards about half the range: O(log n) time and O(1)
              iterative space.
            </li>
          </ul>
        )}

        {pseudocodeOpen && (
          <pre className="overflow-x-auto rounded-lg border border-[#1B2E1B] bg-black p-4 text-xs sm:text-sm font-mono tabular-nums text-zinc-200 leading-relaxed">
{`low = 0, high = arr.length - 1
while low <= high:
  mid = Math.floor((low + high) / 2)
  if arr[mid] == target:
    return mid
  else if arr[mid] < target:
    low = mid + 1
  else:
    high = mid - 1
return -1  // target absent`}
          </pre>
        )}
      </div>
    </section>
  );
}
