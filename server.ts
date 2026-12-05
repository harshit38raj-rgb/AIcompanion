import "dotenv/config";
import express, { type Request } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { randomUUID } from "node:crypto";
import { isIP } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import {
  createConceptChat,
  createGeminiEvaluator
} from "./src/provider.ts";
import {
  createRun,
  handleTurn,
  publicState,
  type RunState
} from "./src/state-machine.ts";
import {
  EXERCISE_SUMMARIES,
  getExerciseById
} from "./src/concept.ts";

const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "32kb" }));

function extractClientIp(req: Request): string {
  const forwarded = req.headers.forwarded;
  if (typeof forwarded === "string") {
    const match = forwarded.match(/for=(?:"([^"]+)"|([^;,\s]+))/i);
    const rawFor = (match?.[1] ?? match?.[2] ?? "").trim();
    if (rawFor && rawFor.toLowerCase() !== "unknown" && !rawFor.startsWith("_")) {
      let candidate = rawFor;
      if (candidate.startsWith("[")) {
        const bracketEnd = candidate.indexOf("]");
        if (bracketEnd !== -1) {
          candidate = candidate.slice(1, bracketEnd);
        }
      } else if (candidate.includes(":") && candidate.indexOf(":") === candidate.lastIndexOf(":")) {
        candidate = candidate.split(":")[0];
      }
      if (isIP(candidate) !== 0) {
        return candidate;
      }
    }
  }
  return req.ip || req.socket.remoteAddress || "127.0.0.1";
}

const apiLimiter = rateLimit({
  windowMs: 60_000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => ipKeyGenerator(extractClientIp(req))
});
app.use("/api", apiLimiter);

const MAX_RUNS = 2000;
const runs = new Map<string, RunState>();
const evaluate = createGeminiEvaluator();
const chatWithTutor = createConceptChat();

const ChatRequestSchema = z.object({
  message: z.string().trim().min(1).max(1500),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        text: z.string().max(1500)
      })
    )
    .max(12)
    .optional()
    .default([])
});

app.post("/api/run", (req, res) => {
  if (runs.size >= MAX_RUNS) {
    const oldestKey = runs.keys().next().value;
    if (oldestKey) runs.delete(oldestKey);
  }
  const exerciseId =
    typeof req.body?.exerciseId === "string" ? req.body.exerciseId : undefined;
  const concept = getExerciseById(exerciseId);
  const id = randomUUID();
  const run = createRun(id, concept);
  runs.set(id, run);
  res.json({
    runId: id,
    state: publicState(run),
    concept,
    exercises: EXERCISE_SUMMARIES
  });
});

app.post("/api/tutor", async (req, res) => {
  const body = req.body ?? {};
  const runId = typeof body.runId === "string" ? body.runId : "";
  const message = typeof body.message === "string" ? body.message : "";
  const showSolution = body.showSolution === true;

  const run = runs.get(runId);
  if (!run) {
    res.status(404).json({ error: "Run not found. Start a new run." });
    return;
  }

  try {
    const result = await handleTurn(run, message, { evaluate, showSolution });
    res.json(result);
  } catch {
    res.status(500).json({ error: "Tutor request failed." });
  }
});

app.post("/api/chat", async (req, res) => {
  const parsed = ChatRequestSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: "Please enter a question under 1500 characters." });
    return;
  }

  try {
    const reply = await chatWithTutor(parsed.data.message, parsed.data.history);
    res.json({ reply });
  } catch (err) {
    const message =
      err instanceof Error && err.message.includes("not configured")
        ? "AI chat requires a configured Gemini API key in Settings > Secrets."
        : "AI chat is temporarily unavailable. Please try again.";
    const status =
      err instanceof Error && err.message.includes("not configured") ? 503 : 502;
    res.status(status).json({ error: message });
  }
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

const rootDir = path.dirname(fileURLToPath(import.meta.url));

if (process.env.NODE_ENV === "production") {
  const distDir = path.resolve(rootDir, "dist");
  app.use(express.static(distDir));
  app.get("*", (_req, res) => {
    res.sendFile(path.resolve(distDir, "index.html"));
  });
} else {
  const { createServer: createViteServer } = await import("vite");
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: "spa"
  });
  app.use(vite.middlewares);
}

const port = Number(process.env.PORT || 3000);
app.listen(port, "0.0.0.0", () => {
  console.log(`Tutor API and web app listening on port ${port}`);
});
