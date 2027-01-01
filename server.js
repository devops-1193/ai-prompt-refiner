
import express from "express";
import OpenAI from "openai";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;

// Resolve the public folder relative to this file
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicPath = path.join(__dirname, "public");

// Security and middleware
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "20kb" }));

app.use(
  "/api/",
  rateLimit({
    windowMs: 60_000,
    limit: 15,
    standardHeaders: "draft-7",
    legacyHeaders: false
  })
);

// Serve frontend files
app.use(express.static(publicPath));

// Explicit homepage route
app.get("/", (_req, res) => {
  res.sendFile(path.join(publicPath, "index.html"));
});

// OpenAI client
const client = process.env.OPENAI_API_KEY
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;

// AI prompt refinement endpoint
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

    const safeOption = (value, fallback) =>
      typeof value === "string" ? value.slice(0, 100) : fallback;

    const selectedType = safeOption(type, "General");
    const selectedStyle = safeOption(style, "Choose automatically");
    const selectedLanguage = safeOption(language, "Same as my idea");
    const selectedFormat = safeOption(format, "Choose automatically");
    const selectedPlatform = safeOption(platform, "Universal prompt");
    const selectedMode = safeOption(mode, "Detailed");

    const instructions = `
You are an expert universal AI prompt engineer.

Transform the user's rough idea into a clear, specific, high-quality prompt ready to paste into the requested AI tool.

Preserve the user's intent. Do not invent essential facts. Resolve ambiguity with sensible assumptions and include placeholders only when genuinely necessary.

Target output type: ${selectedType}
Target tool: ${selectedPlatform}
Style/tone: ${selectedStyle}
Output language: ${selectedLanguage}
Format/aspect ratio: ${selectedFormat}
Detail level: ${selectedMode}

For VIDEO prompts, include subject, setting, action, scene progression, camera/framing, lighting, mood, dialogue/audio if useful, continuity, duration/format if supplied, and ending.

For IMAGE prompts, include subject, composition, setting, perspective, lighting, palette, style, texture, and aspect ratio if supplied. Do not request text in an image unless relevant.

For CODE prompts, specify goal, behavior, stack if supplied, constraints, edge cases, security, accessibility, and expected deliverables. Never claim code was executed.

For WRITING prompts, specify audience, purpose, tone, structure, key points, length if supplied, and output format.

For GENERAL prompts, clarify objective, context, constraints, steps, and expected output.

Return only the refined prompt, without a preamble, explanation, quotation marks, or markdown code fence.
`;

    const response = await client.responses.create({
      model: process.env.OPENAI_MODEL || "gpt-6.3-astra",
      instructions,
      input: idea.trim(),
      max_output_tokens:
        selectedMode === "Concise"
          ? 500
          : selectedMode === "Professional"
          ? 1300
          : 1000
    });

    const prompt = response.output_text?.trim();

    if (!prompt) {
      return res.status(502).json({
        error: "The AI returned an empty result. Please try again."
      });
    }

    return res.json({ prompt });

  } catch (err) {
    console.error("Refine error:", err?.message || err);

    return res.status(500).json({
      error: "Could not refine the prompt right now. Please try again."
    });
  }
});

// Health check
app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(client)
  });
});

// Start server
app.listen(port, "0.0.0.0", () => {
  console.log(`AI Prompt Refiner running on port ${port}`);
});
