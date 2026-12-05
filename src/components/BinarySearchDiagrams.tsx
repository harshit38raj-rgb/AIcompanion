import { useState } from "react";
import type { ConceptCard } from "../concept.ts";

export type ConceptualDiagramKind = "flowchart" | "halving" | "boundaries";

export function detectConceptualDiagramKind(
  text: string
): ConceptualDiagramKind {
  const lower = text.toLowerCase();
  if (
    /\b(log|complex|halv|half|time|space|how many steps|number of steps|max steps|worst case|o\(log|speed|efficien)\b/.test(
      lower
    )
  ) {
    return "halving";
  }
  if (
    /\b(low|high|bound|update|mid\s*\+\s*1|mid\s*-\s*1|absent|not found|terminat|overflow|duplicat)\b/.test(
      lower
    )
  ) {
    return "boundaries";
  }
  return "flowchart";
}

type FlowchartFocus = "all" | "mid" | "match" | "right" | "left" | "stop";

const FLOWCHART_EXPLANATIONS: Record<FlowchartFocus, string> = {
  all: "Click any step in the diagram to inspect how binary search decides its next move.",
  mid: "Compute mid = Math.floor((low + high) / 2) to inspect the middle element of the active window.",
  match: "When arr[mid] == target, the search succeeds immediately and returns mid.",
  right:
    "When arr[mid] < target, all elements up to mid are too small, so discard the left half and set low = mid + 1.",
  left: "When arr[mid] > target, all elements from mid onward are too large, so discard the right half and set high = mid - 1.",
  stop: "When low becomes greater than high (low > high), the search window is empty and the target is absent (-1)."
};

export function FlowchartDiagram({ compact = false }: { compact?: boolean }) {
  const [focus, setFocus] = useState<FlowchartFocus>("all");

  const strokeFor = (node: FlowchartFocus) =>
    focus === node ? "#39FF14" : "#2D4F2D";
  const fillFor = (node: FlowchartFocus) =>
    focus === node ? "#0E290C" : "#081008";

  const interactiveNodeProps = (node: FlowchartFocus, label: string) => ({
    role: "button" as const,
    tabIndex: 0,
    "aria-label": label,
    "aria-pressed": focus === node,
    onClick: () => setFocus(node),
    onKeyDown: (event: React.KeyboardEvent<SVGRectElement>) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        setFocus(node);
      }
    }
  });

  return (
    <div className="space-y-3">
      {!compact && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Highlight flowchart step">
          {(
            [
              { id: "all", label: "Full Flow" },
              { id: "mid", label: "1. Compute Mid" },
              { id: "match", label: "2a. Match" },
              { id: "right", label: "2b. Go Right" },
              { id: "left", label: "2c. Go Left" },
              { id: "stop", label: "3. Not Found" }
            ] as const
          ).map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setFocus(btn.id)}
              aria-pressed={focus === btn.id}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                focus === btn.id
                  ? "bg-[#39FF14] text-black border-[#39FF14] font-semibold"
                  : "bg-black text-zinc-300 border-[#1E331E] hover:border-[#39FF14]/60"
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      )}

      <div className="rounded-lg border border-[#1B2E1B] bg-[#040804] p-3 overflow-x-auto">
        <svg
          viewBox="0 0 760 360"
          className="w-full min-w-[560px] h-auto select-none"
          role="img"
          aria-label="Binary search decision flowchart diagram showing initialization, loop condition low <= high, mid computation, three comparison branches, and return -1 when absent."
        >
          <defs>
            <marker
              id="arrow-neon"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#39FF14" />
            </marker>
            <marker
              id="arrow-muted"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#6B8E6B" />
            </marker>
          </defs>

          {/* 1. Start node */}
          <rect
            x="245"
            y="14"
            width="270"
            height="42"
            rx="8"
            fill="#0A140A"
            stroke="#2D4F2D"
            strokeWidth="1.5"
          />
          <text
            x="380"
            y="40"
            textAnchor="middle"
            fill="#F4FFF4"
            fontSize="13"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="600"
          >
            low = 0, high = n - 1
          </text>

          <line
            x1="380"
            y1="56"
            x2="380"
            y2="78"
            stroke="#6B8E6B"
            strokeWidth="1.8"
            markerEnd="url(#arrow-muted)"
          />

          {/* 2. Condition node */}
          <rect
            x="265"
            y="82"
            width="230"
            height="42"
            rx="8"
            fill={fillFor("stop")}
            stroke={strokeFor("stop")}
            strokeWidth="1.8"
            className="cursor-pointer"
            {...interactiveNodeProps("stop", "Loop condition while low is less than or equal to high")}
          />
          <text
            x="380"
            y="108"
            textAnchor="middle"
            fill="#39FF14"
            fontSize="13"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="700"
            className="pointer-events-none"
          >
            while (low &lt;= high) ?
          </text>

          {/* False branch -> Return -1 */}
          <line
            x1="495"
            y1="103"
            x2="582"
            y2="103"
            stroke={focus === "stop" ? "#39FF14" : "#6B8E6B"}
            strokeWidth="1.8"
            markerEnd={
              focus === "stop" ? "url(#arrow-neon)" : "url(#arrow-muted)"
            }
          />
          <text
            x="538"
            y="95"
            textAnchor="middle"
            fill="#F87171"
            fontSize="11"
            fontFamily="Plus Jakarta Sans, sans-serif"
            fontWeight="600"
          >
            False
          </text>
          <rect
            x="588"
            y="82"
            width="150"
            height="42"
            rx="8"
            fill={focus === "stop" ? "#2A0B0B" : "#160909"}
            stroke={focus === "stop" ? "#F87171" : "#5C2222"}
            strokeWidth="1.8"
            className="cursor-pointer"
            {...interactiveNodeProps("stop", "Return minus one when target is absent")}
          />
          <text
            x="663"
            y="108"
            textAnchor="middle"
            fill="#FCA5A5"
            fontSize="13"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="600"
            className="pointer-events-none"
          >
            return -1 (absent)
          </text>

          {/* True branch -> Mid */}
          <line
            x1="380"
            y1="124"
            x2="380"
            y2="152"
            stroke="#39FF14"
            strokeWidth="1.8"
            markerEnd="url(#arrow-neon)"
          />
          <text
            x="398"
            y="142"
            fill="#39FF14"
            fontSize="11"
            fontFamily="Plus Jakarta Sans, sans-serif"
            fontWeight="600"
          >
            True
          </text>

          {/* 3. Compute Mid */}
          <rect
            x="225"
            y="156"
            width="310"
            height="44"
            rx="8"
            fill={fillFor("mid")}
            stroke={strokeFor("mid")}
            strokeWidth="1.8"
            className="cursor-pointer"
            {...interactiveNodeProps("mid", "Compute middle index floor of low plus high divided by 2")}
          />
          <text
            x="380"
            y="183"
            textAnchor="middle"
            fill="#FBBF24"
            fontSize="13"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="700"
            className="pointer-events-none"
          >
            mid = floor((low + high) / 2)
          </text>

          {/* Three split connectors */}
          <path
            d="M 380 200 L 380 222 M 130 222 L 630 222 M 130 222 L 130 246 M 380 222 L 380 246 M 630 222 L 630 246"
            fill="none"
            stroke="#6B8E6B"
            strokeWidth="1.8"
          />
          <line
            x1="130"
            y1="238"
            x2="130"
            y2="246"
            stroke="#38BDF8"
            strokeWidth="2"
            markerEnd="url(#arrow-muted)"
          />
          <line
            x1="380"
            y1="238"
            x2="380"
            y2="246"
            stroke="#39FF14"
            strokeWidth="2"
            markerEnd="url(#arrow-neon)"
          />
          <line
            x1="630"
            y1="238"
            x2="630"
            y2="246"
            stroke="#4ADE80"
            strokeWidth="2"
            markerEnd="url(#arrow-muted)"
          />

          {/* Left Branch: arr[mid] < target */}
          <rect
            x="24"
            y="250"
            width="212"
            height="68"
            rx="8"
            fill={fillFor("right")}
            stroke={focus === "right" ? "#39FF14" : "#25506B"}
            strokeWidth="1.8"
            className="cursor-pointer"
            {...interactiveNodeProps("right", "Case arr[mid] less than target: set low equals mid plus 1")}
          />
          <text
            x="130"
            y="274"
            textAnchor="middle"
            fill="#7DD3FC"
            fontSize="12.5"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="600"
            className="pointer-events-none"
          >
            arr[mid] &lt; target
          </text>
          <text
            x="130"
            y="296"
            textAnchor="middle"
            fill="#E4E4E7"
            fontSize="12"
            fontFamily="IBM Plex Mono, monospace"
            className="pointer-events-none"
          >
            low = mid + 1 (right half)
          </text>

          {/* Center Branch: arr[mid] == target */}
          <rect
            x="274"
            y="250"
            width="212"
            height="68"
            rx="8"
            fill={focus === "match" ? "#0E2E0B" : "#0A1B09"}
            stroke="#39FF14"
            strokeWidth={focus === "match" ? "2.4" : "1.6"}
            className="cursor-pointer"
            {...interactiveNodeProps("match", "Case arr[mid] equals target: return mid")}
          />
          <text
            x="380"
            y="274"
            textAnchor="middle"
            fill="#39FF14"
            fontSize="12.5"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="700"
            className="pointer-events-none"
          >
            arr[mid] == target
          </text>
          <text
            x="380"
            y="296"
            textAnchor="middle"
            fill="#F4FFF4"
            fontSize="12"
            fontFamily="IBM Plex Mono, monospace"
            className="pointer-events-none"
          >
            return mid (found!)
          </text>

          {/* Right Branch: arr[mid] > target */}
          <rect
            x="524"
            y="250"
            width="212"
            height="68"
            rx="8"
            fill={fillFor("left")}
            stroke={focus === "left" ? "#39FF14" : "#22522E"}
            strokeWidth="1.8"
            className="cursor-pointer"
            {...interactiveNodeProps("left", "Case arr[mid] greater than target: set high equals mid minus 1")}
          />
          <text
            x="630"
            y="274"
            textAnchor="middle"
            fill="#86EFAC"
            fontSize="12.5"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="600"
            className="pointer-events-none"
          >
            arr[mid] &gt; target
          </text>
          <text
            x="630"
            y="296"
            textAnchor="middle"
            fill="#E4E4E7"
            fontSize="12"
            fontFamily="IBM Plex Mono, monospace"
            className="pointer-events-none"
          >
            high = mid - 1 (left half)
          </text>

          {/* Loop back connectors */}
          <path
            d="M 130 318 L 130 342 L 10 342 L 10 103 L 260 103"
            fill="none"
            stroke="#38BDF8"
            strokeOpacity="0.65"
            strokeWidth="1.6"
            strokeDasharray="4 4"
            markerEnd="url(#arrow-muted)"
          />
          <path
            d="M 630 318 L 630 342 L 750 342 L 750 176 L 542 176"
            fill="none"
            stroke="#4ADE80"
            strokeOpacity="0.55"
            strokeWidth="1.6"
            strokeDasharray="4 4"
          />
          <text
            x="380"
            y="347"
            textAnchor="middle"
            fill="#9CA3AF"
            fontSize="11"
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            Repeat loop with updated search window
          </text>
        </svg>
      </div>

      {!compact && (
        <p className="text-sm text-zinc-300 leading-relaxed">
          {FLOWCHART_EXPLANATIONS[focus]}
        </p>
      )}
    </div>
  );
}

export function HalvingDiagram() {
  const levels = [
    {
      label: "Start",
      size: "n items",
      width: 620,
      midX: 310,
      note: "Check 1 middle element; eliminate 50%"
    },
    {
      label: "Step 2",
      size: "n / 2 items",
      width: 310,
      midX: 155,
      note: "Remaining half; eliminate another 25%"
    },
    {
      label: "Step 3",
      size: "n / 4 items",
      width: 155,
      midX: 77,
      note: "Quarter window; 1 middle check"
    },
    {
      label: "Last",
      size: "1 item",
      width: 48,
      midX: 24,
      note: "At most ⌊log₂(n)⌋ + 1 checks total"
    }
  ];

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-[#1B2E1B] bg-[#040804] p-3 overflow-x-auto">
        <svg
          viewBox="0 0 760 250"
          className="w-full min-w-[540px] h-auto select-none"
          role="img"
          aria-label="Search-space halving diagram illustrating how each comparison cuts remaining elements from n to n/2 to n/4 down to 1 in O(log n) time."
        >
          {levels.map((lvl, idx) => {
            const y = 20 + idx * 54;
            return (
              <g key={lvl.label}>
                <text
                  x="16"
                  y={y + 21}
                  fill="#9CA3AF"
                  fontSize="12"
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight="600"
                >
                  {lvl.label}
                </text>
                <rect
                  x="90"
                  y={y}
                  width="460"
                  height="32"
                  rx="6"
                  fill="#0A100A"
                  stroke="#1B2E1B"
                  strokeWidth="1"
                />
                <rect
                  x="90"
                  y={y}
                  width={Math.round((lvl.width / 620) * 460)}
                  height="32"
                  rx="6"
                  fill={idx === levels.length - 1 ? "#39FF14" : "#10300E"}
                  stroke="#39FF14"
                  strokeWidth="1.5"
                />
                <line
                  x1={90 + Math.round((lvl.midX / 620) * 460)}
                  y1={y - 3}
                  x2={90 + Math.round((lvl.midX / 620) * 460)}
                  y2={y + 35}
                  stroke="#FBBF24"
                  strokeWidth="2"
                />
                <text
                  x={98 + Math.round((lvl.width / 620) * 460)}
                  y={y + 20}
                  fill="#F4FFF4"
                  fontSize="11.5"
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight="600"
                >
                  {lvl.size}
                </text>
                <text
                  x="564"
                  y={y + 20}
                  fill="#A1A1AA"
                  fontSize="11"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                >
                  {lvl.note}
                </text>
              </g>
            );
          })}
          <text
            x="90"
            y="238"
            fill="#FBBF24"
            fontSize="11"
            fontFamily="IBM Plex Mono, monospace"
          >
            | Yellow line = mid inspected each step · Constant O(1) variables (low, mid, high)
          </text>
        </svg>
      </div>
    </div>
  );
}

export function BoundaryDiagram() {
  const sample = [2, 5, 9, 14, 20, 27, 35];

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-[#1B2E1B] bg-[#040804] p-3 overflow-x-auto">
        <svg
          viewBox="0 0 760 250"
          className="w-full min-w-[540px] h-auto select-none"
          role="img"
          aria-label="Diagram comparing how low=mid+1 discards the left half and high=mid-1 discards the right half on an illustrative array [2, 5, 9, 14, 20, 27, 35]."
        >
          {/* Case A: arr[mid] < target -> low = mid + 1 */}
          <text
            x="18"
            y="26"
            fill="#38BDF8"
            fontSize="12.5"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="700"
          >
            Case A: arr[mid] &lt; target (e.g. 14 &lt; 27) → set low = mid + 1
          </text>
          {sample.map((val, i) => {
            const x = 18 + i * 70;
            const discarded = i <= 3;
            const isMid = i === 3;
            const isNewLow = i === 4;
            return (
              <g key={`a-${i}`}>
                <rect
                  x={x}
                  y="38"
                  width="58"
                  height="44"
                  rx="6"
                  fill={discarded ? "#0B0E0B" : "#0D240B"}
                  stroke={
                    isMid
                      ? "#FBBF24"
                      : isNewLow
                      ? "#38BDF8"
                      : discarded
                      ? "#1F291F"
                      : "#39FF14"
                  }
                  strokeWidth={isMid || isNewLow ? "2" : "1.2"}
                  opacity={discarded ? 0.42 : 1}
                />
                <text
                  x={x + 29}
                  y="65"
                  textAnchor="middle"
                  fill={discarded ? "#71717A" : "#F4FFF4"}
                  fontSize="14"
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight="600"
                >
                  {val}
                </text>
                {isMid && (
                  <text
                    x={x + 29}
                    y="98"
                    textAnchor="middle"
                    fill="#FBBF24"
                    fontSize="10.5"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    old mid
                  </text>
                )}
                {isNewLow && (
                  <text
                    x={x + 29}
                    y="98"
                    textAnchor="middle"
                    fill="#38BDF8"
                    fontSize="10.5"
                    fontFamily="IBM Plex Mono, monospace"
                    fontWeight="700"
                  >
                    new low
                  </text>
                )}
              </g>
            );
          })}
          <text
            x="522"
            y="64"
            fill="#A1A1AA"
            fontSize="11.5"
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            Left side [0..3] discarded
          </text>

          {/* Case B: arr[mid] > target -> high = mid - 1 */}
          <text
            x="18"
            y="142"
            fill="#4ADE80"
            fontSize="12.5"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="700"
          >
            Case B: arr[mid] &gt; target (e.g. 14 &gt; 5) → set high = mid - 1
          </text>
          {sample.map((val, i) => {
            const x = 18 + i * 70;
            const discarded = i >= 3;
            const isMid = i === 3;
            const isNewHigh = i === 2;
            return (
              <g key={`b-${i}`}>
                <rect
                  x={x}
                  y="154"
                  width="58"
                  height="44"
                  rx="6"
                  fill={discarded ? "#0B0E0B" : "#0D240B"}
                  stroke={
                    isMid
                      ? "#FBBF24"
                      : isNewHigh
                      ? "#4ADE80"
                      : discarded
                      ? "#1F291F"
                      : "#39FF14"
                  }
                  strokeWidth={isMid || isNewHigh ? "2" : "1.2"}
                  opacity={discarded ? 0.42 : 1}
                />
                <text
                  x={x + 29}
                  y="181"
                  textAnchor="middle"
                  fill={discarded ? "#71717A" : "#F4FFF4"}
                  fontSize="14"
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight="600"
                >
                  {val}
                </text>
                {isNewHigh && (
                  <text
                    x={x + 29}
                    y="214"
                    textAnchor="middle"
                    fill="#4ADE80"
                    fontSize="10.5"
                    fontFamily="IBM Plex Mono, monospace"
                    fontWeight="700"
                  >
                    new high
                  </text>
                )}
                {isMid && (
                  <text
                    x={x + 29}
                    y="214"
                    textAnchor="middle"
                    fill="#FBBF24"
                    fontSize="10.5"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    old mid
                  </text>
                )}
              </g>
            );
          })}
          <text
            x="522"
            y="180"
            fill="#A1A1AA"
            fontSize="11.5"
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            Right side [3..6] discarded
          </text>

          <text
            x="18"
            y="240"
            fill="#FCA5A5"
            fontSize="11"
            fontFamily="IBM Plex Mono, monospace"
          >
            Loop stops when low &gt; high (search window becomes empty → target absent).
          </text>
        </svg>
      </div>
    </div>
  );
}

/**
 * Rendered inside SolutionBlock ONLY after the run has ended / solution is revealed.
 * Visualizes each step's active window [low..high], inspected mid, and outcome as an SVG diagram.
 */
export function SolutionTraceDiagram({ concept }: { concept: ConceptCard }) {
  const n = concept.array.length;
  const rows = concept.referenceRows;
  const rowHeight = 46;
  const svgHeight = 36 + rows.length * rowHeight + 24;
  const cellW = 46;
  const startX = 76;

  return (
    <div className="rounded-lg border border-[#1B2E1B] bg-[#040804] p-3 overflow-x-auto">
      <svg
        viewBox={`0 0 740 ${svgHeight}`}
        className="w-full min-w-[560px] h-auto select-none"
        role="img"
        aria-label={`Visual trace diagram for target ${concept.target} showing active ranges and mid checks across ${rows.length} iterations.`}
      >
        {/* Index header */}
        {concept.array.map((val, idx) => (
          <g key={`hdr-${idx}`}>
            <text
              x={startX + idx * cellW + cellW / 2 - 3}
              y="14"
              textAnchor="middle"
              fill="#71717A"
              fontSize="10"
              fontFamily="IBM Plex Mono, monospace"
            >
              [{idx}]
            </text>
            <text
              x={startX + idx * cellW + cellW / 2 - 3}
              y="28"
              textAnchor="middle"
              fill="#E4E4E7"
              fontSize="11"
              fontFamily="IBM Plex Mono, monospace"
              fontWeight="600"
            >
              {val}
            </text>
          </g>
        ))}

        {rows.map((row, rIdx) => {
          const iter = row[0];
          const low = Number(row[1]);
          const high = Number(row[2]);
          const mid = Number(row[3]);
          const decision = row[5];
          const y = 38 + rIdx * rowHeight;
          const isFoundStep =
            concept.foundIndex !== null && mid === concept.foundIndex;

          return (
            <g key={`row-${iter}`}>
              <text
                x="10"
                y={y + 22}
                fill="#39FF14"
                fontSize="11.5"
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="700"
              >
                Iter {iter}
              </text>

              {concept.array.map((val, idx) => {
                const inWindow = idx >= low && idx <= high;
                const isMid = idx === mid;
                const x = startX + idx * cellW;
                return (
                  <g key={`c-${iter}-${idx}`}>
                    <rect
                      x={x}
                      y={y + 4}
                      width={cellW - 6}
                      height="28"
                      rx="5"
                      fill={
                        isMid && isFoundStep
                          ? "#39FF14"
                          : isMid
                          ? "#2B2106"
                          : inWindow
                          ? "#0D240B"
                          : "#090C09"
                      }
                      stroke={
                        isMid && isFoundStep
                          ? "#A6FF96"
                          : isMid
                          ? "#FBBF24"
                          : inWindow
                          ? "#2E5E2E"
                          : "#181E18"
                      }
                      strokeWidth={isMid ? "1.8" : "1"}
                      opacity={inWindow ? 1 : 0.3}
                    />
                    <text
                      x={x + (cellW - 6) / 2}
                      y={y + 22}
                      textAnchor="middle"
                      fill={
                        isMid && isFoundStep
                          ? "#000000"
                          : isMid
                          ? "#FBBF24"
                          : inWindow
                          ? "#F4FFF4"
                          : "#52525B"
                      }
                      fontSize="11.5"
                      fontFamily="IBM Plex Mono, monospace"
                      fontWeight={isMid ? "700" : "500"}
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              <text
                x={startX + n * cellW + 10}
                y={y + 22}
                fill={isFoundStep ? "#39FF14" : "#D4D4D8"}
                fontSize="11"
                fontFamily="Plus Jakarta Sans, sans-serif"
                fontWeight={isFoundStep ? "700" : "500"}
              >
                {decision}
              </text>
            </g>
          );
        })}

        <text
          x={startX}
          y={svgHeight - 6}
          fill="#9CA3AF"
          fontSize="10.5"
          fontFamily="IBM Plex Mono, monospace"
        >
          Highlighted = active [low..high] window · Amber = mid checked · Neon green = match
        </text>
      </svg>
    </div>
  );
}

export function DiagramExplainerPanel() {
  const [tab, setTab] = useState<ConceptualDiagramKind>("flowchart");

  return (
    <section
      id="diagrams"
      aria-labelledby="diagrams-heading"
      className="bg-[#070B07] border border-[#1B2E1B] rounded-xl p-6 sm:p-7"
    >
      <div className="pb-4 border-b border-[#192919] flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2
            id="diagrams-heading"
            className="text-xl font-bold tracking-tight text-zinc-50"
          >
            Visual explanation diagrams
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            Explore how binary search branches, halves the array, and updates
            boundaries using step-by-step diagrams.
          </p>
        </div>

        <div
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-black border border-[#1E331E] rounded-lg"
          role="tablist"
          aria-label="Select conceptual diagram"
        >
          {(
            [
              { id: "flowchart", label: "Decision Flowchart" },
              { id: "halving", label: "Halving (O(log n))" },
              { id: "boundaries", label: "Boundary Updates" }
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`px-3 py-1.5 min-h-[34px] text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.id
                  ? "bg-[#39FF14] text-black"
                  : "text-zinc-300 hover:text-zinc-50"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5" role="tabpanel">
        {tab === "flowchart" && <FlowchartDiagram />}
        {tab === "halving" && <HalvingDiagram />}
        {tab === "boundaries" && <BoundaryDiagram />}
      </div>
    </section>
  );
}
