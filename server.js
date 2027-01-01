import express from "express";
import OpenAI from "openai";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import dotenv from "dotenv";

dotenv.config();
const app = express();
const port = process.env.PORT || 3000;

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "20kb" }));
app.use(express.static("public"));
app.use("/api/", rateLimit({ windowMs: 60_000, limit: 15, standardHeaders: "draft-7", legacyHeaders: false }));

const client = process.env.OPENAI_API_KEY ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY }) : null;

app.post("/api/refine", async (req, res) => {
  try {
    if (!client) return res.status(503).json({ error: "AI is not configured yet. Add OPENAI_API_KEY to your .env file and restart the server." });
    const { idea, type = "General", style = "Choose automatically", language = "Same as my idea", format = "Choose automatically", platform = "Universal prompt", mode = "Detailed" } = req.body || {};
    if (typeof idea !== "string" || !idea.trim()) return res.status(400).json({ error: "Please enter an idea to refine." });
    if (idea.length > 4000) return res.status(400).json({ error: "Please keep your idea under 4,000 characters." });

    const instructions = `You are an expert universal AI prompt engineer. Transform the user's rough idea into a clear, specific, high-quality prompt that is ready to paste into the requested AI tool.
Preserve the user's intent. Do not invent essential facts. Resolve ambiguity with sensible assumptions, and include placeholders only when genuinely necessary.
Target output type: ${type}. Target tool: ${platform}. Style/tone: ${style}. Output language: ${language}. Format/aspect ratio: ${format}. Detail level: ${mode}.
For VIDEO prompts, include subject, setting, action, scene progression, camera/framing, lighting, mood, dialogue/audio if useful, continuity, duration/format if supplied, and ending.
For IMAGE prompts, include subject, composition, setting, perspective, lighting, palette, style, texture, and aspect ratio if supplied. Do not request text in an image unless relevant.
For CODE prompts, specify goal, behavior, stack if supplied, constraints, edge cases, security, accessibility, and expected deliverables. Never claim code was executed.
For WRITING prompts, specify audience, purpose, tone, structure, key points, length if supplied, and output format.
For GENERAL prompts, clarify objective, context, constraints, steps, and expected output.
Return only the refined prompt, with no preamble, explanation, quotation marks, or markdown code fence.`;

    const response = await client.responses.create({
      model: process.env.OPENAI_MODEL || "gpt-6.3-astra",
      instructions,
      input: idea.trim(),
      max_output_tokens: mode === "Concise" ? 500 : mode === "Professional" ? 1300 : 1000
    });
    const prompt = response.output_text?.trim();
    if (!prompt) return res.status(502).json({ error: "The AI returned an empty result. Please try again." });
    res.json({ prompt });
  } catch (err) {
    console.error("Refine error:", err?.message || err);
    res.status(500).json({ error: "Could not refine the prompt right now. Please try again." });
  }
});

app.get("/api/health", (_req, res) => res.json({ ok: true, aiConfigured: Boolean(client) }));
app.listen(port, () => console.log(`AI Prompt Refiner running at http://localhost:${port}`));
