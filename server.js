
import express from "express";
import OpenAI from "openai";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicFolder = path.join(__dirname, "public");

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "20kb" }));

// Limit API requests
app.use(
  "/api/",
  rateLimit({
    windowMs: 60 * 1000,
    limit: 15,
    standardHeaders: "draft-7",
    legacyHeaders: false
  })
);

const client = process.env.OPENAI_API_KEY
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;

// Health check
app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(client),
    app: "AI Prompt Refiner"
  });
});

// AI prompt refinement
app.post("/api/refine", async (req, res) => {
  try {
    if (!client) {
      return res.status(503).json({
        error: "AI is not configured. Please check the OPENAI_API_KEY environment variable."
      });
    }

    const {
      idea,
      type = "General",
      style = "Choose automatically",
      language = "Same as my idea",
      format = "Choose automatically",
      platform = "Universal prompt",
      mode = "Detailed"
    } = req.body || {};

    if (typeof idea !== "string" || !idea.trim()) {
      return res.status(400).json({
        error: "Please enter an idea to refine."
      });
    }

    if (idea.length > 4000) {
      return res.status(400).json({
        error: "Please keep your idea under 4,000 characters."
      });
    }

    const instructions = `
You are an expert universal AI prompt engineer.

Transform the user's rough idea into a clear, specific, high-quality prompt ready to paste into the requested AI tool.

Preserve the user's original intention.
Do not invent essential facts.
Resolve ambiguity with sensible assumptions.
Use placeholders only when genuinely necessary.

Target output type: ${type}
Target AI tool: ${platform}
Style and tone: ${style}
Output language: ${language}
Format or aspect ratio: ${format}
Detail level: ${mode}

For VIDEO prompts, include:
Subject, setting, action, scene progression, camera framing,
lighting, mood, audio, continuity, duration if supplied, and ending.

For IMAGE prompts, include:
Subject, composition, setting, perspective, lighting, colors,
visual style, texture, and aspect ratio if supplied.

For CODE prompts, include:
Goal, functionality, technology stack if supplied, constraints,
edge cases, security, accessibility, and expected deliverables.
Never claim code has been executed.

For WRITING prompts, include:
Audience, purpose, tone, structure, key points, length if supplied,
and output format.

For GENERAL prompts, clarify:
Objective, context, constraints, steps, and expected output.

Return ONLY the refined prompt.
Do not include an introduction or explanation.
Do not wrap the prompt in quotation marks or markdown code fences.
`;

    const response = await client.responses.create({
      model: process.env.OPENAI_MODEL || "gpt-6.3-astra",
      instructions,
      input: idea.trim(),
      max_output_tokens:
        mode === "Concise" ? 500 :
        mode === "Professional" ? 1300 : 1000
    });

    const prompt = response.output_text?.trim();

    if (!prompt) {
      return res.status(502).json({
        error: "The AI returned an empty result. Please try again."
      });
    }

    return res.json({ prompt });

  } catch (error) {
    console.error("Refine error:", error);
    return res.status(500).json({
      error: "Could not refine your prompt. Please try again."
    });
  }
});

// Serve the actual website
app.use(express.static(publicFolder));

app.get("/", (req, res) => {
  res.sendFile(path.join(publicFolder, "index.html"));
});

// Start server
app.listen(PORT, "0.0.0.0", () => {
  console.log(`AI Prompt Refiner running on port ${PORT}`);
});
