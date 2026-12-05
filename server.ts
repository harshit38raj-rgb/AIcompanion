import "dotenv/config";
import express, {
  type NextFunction,
  type Request,
  type Response
} from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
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
  type EvaluateFn,
  type RunState
} from "./src/state-machine.ts";
import {
  EXERCISE_SUMMARIES,
  getExerciseById
} from "./src/concept.ts";

const MAX_RUNS = 2000;
const RUN_TTL_MS = 2 * 60 * 60 * 1000;

const RunRequestSchema = z.object({
  exerciseId: z.string().trim().min(1).max(64).optional()
});

const TutorRequestSchema = z.object({
  runId: z.string().trim().min(1).max(64),
  message: z.string().max(1500).optional().default(""),
  showSolution: z.boolean().optional().default(false)
});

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

interface StoredRun {
  state: RunState;
  lastActiveAt: number;
}

function extractClientIp(req: Request): string {
  const forwarded = req.headers.forwarded;
  if (typeof forwarded === "string") {
    const match = forwarded.match(/for=(?:"([^"]+)"|([^;,\s]+))/i);
    const rawFor = (match?.[1] ?? match?.[2] ?? "").trim();
    if (
      rawFor &&
      rawFor.toLowerCase() !== "unknown" &&
      !rawFor.startsWith("_")
    ) {
      let candidate = rawFor;
      if (candidate.startsWith("[")) {
        const bracketEnd = candidate.indexOf("]");
        if (bracketEnd !== -1) {
          candidate = candidate.slice(1, bracketEnd);
        }
      } else if (
        candidate.includes(":") &&
        candidate.indexOf(":") === candidate.lastIndexOf(":")
      ) {
        candidate = candidate.split(":")[0];
      }
      if (isIP(candidate) !== 0) {
        return candidate;
      }
    }
  }
  return req.ip || req.socket.remoteAddress || "127.0.0.1";
}

export interface CreateAppOptions {
  evaluate?: EvaluateFn;
  chatWithTutor?: (
    message: string,
    history: Array<{ role: "user" | "assistant"; text: string }>
  ) => Promise<string>;
  rateLimitMax?: number;
}

export function createApp(options: CreateAppOptions = {}) {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  // Security headers compatible with AI Studio iframe embedding & WebGL/Google Fonts
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("X-DNS-Prefetch-Control", "off");
    res.setHeader(
      "Permissions-Policy",
      "camera=(), microphone=(), geolocation=()"
    );
    next();
  });

  app.use(express.json({ limit: "32kb" }));

  const apiLimiter = rateLimit({
    windowMs: 60_000,
    limit: options.rateLimitMax ?? 30,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => ipKeyGenerator(extractClientIp(req))
  });

  const runs = new Map<string, StoredRun>();
  const evaluate = options.evaluate ?? createGeminiEvaluator();
  const chatWithTutor = options.chatWithTutor ?? createConceptChat();

  function pruneRuns(now: number) {
    for (const [key, entry] of runs) {
      if (now - entry.lastActiveAt > RUN_TTL_MS) {
        runs.delete(key);
      }
    }
    while (runs.size >= MAX_RUNS) {
      const oldestKey = runs.keys().next().value;
      if (!oldestKey) break;
      runs.delete(oldestKey);
    }
  }

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.post("/api/run", apiLimiter, (req, res) => {
    const parsed = RunRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid exercise selection request." });
      return;
    }

    const now = Date.now();
    pruneRuns(now);

    const concept = getExerciseById(parsed.data.exerciseId);
    const id = randomUUID();
    const run = createRun(id, concept);
    runs.set(id, { state: run, lastActiveAt: now });

    res.json({
      runId: id,
      state: publicState(run),
      concept,
      exercises: EXERCISE_SUMMARIES
    });
  });

  app.post("/api/tutor", apiLimiter, async (req, res) => {
    const parsed = TutorRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid tutor submission payload." });
      return;
    }

    const { runId, message, showSolution } = parsed.data;
    const entry = runs.get(runId);
    if (!entry) {
      res.status(404).json({ error: "Run not found. Start a new run." });
      return;
    }

    const now = Date.now();
    if (now - entry.lastActiveAt > RUN_TTL_MS) {
      runs.delete(runId);
      res.status(404).json({ error: "Run expired. Start a new run." });
      return;
    }

    entry.lastActiveAt = now;

    try {
      const result = await handleTurn(entry.state, message, {
        evaluate,
        showSolution
      });
      res.json(result);
    } catch {
      res.status(500).json({ error: "Tutor request failed." });
    }
  });

  app.post("/api/chat", apiLimiter, async (req, res) => {
    const parsed = ChatRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res
        .status(400)
        .json({ error: "Please enter a question under 1500 characters." });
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
        err instanceof Error && err.message.includes("not configured")
          ? 503
          : 502;
      res.status(status).json({ error: message });
    }
  });

  // Consistent JSON error handler (handles malformed JSON bodies without leaking HTML/stack traces)
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (
      err instanceof SyntaxError &&
      "status" in err &&
      (err as { status?: number }).status === 400
    ) {
      res.status(400).json({ error: "Invalid JSON payload." });
      return;
    }
    if (req.path.startsWith("/api/")) {
      res.status(500).json({ error: "Internal server error." });
      return;
    }
    next(err);
  });

  return app;
}

async function startServer() {
  const app = createApp();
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
}

function isMainEntryPoint(): boolean {
  if (!process.argv[1]) return false;
  try {
    return (
      fs.realpathSync(process.argv[1]) ===
      fs.realpathSync(fileURLToPath(import.meta.url))
    );
  } catch {
    return false;
  }
}

if (isMainEntryPoint()) {
  void startServer();
}
