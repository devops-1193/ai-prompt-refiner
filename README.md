# AI Prompt Refiner v2

An AI-powered prompt refinement web app using the OpenAI Responses API.

## Requirements
- Node.js 20+
- An OpenAI API key with API billing enabled

## Run locally
1. Extract this folder.
2. Open a terminal in this folder and run `npm install`.
3. Copy `.env.example` to `.env`.
4. Put your API key in `.env` as `OPENAI_API_KEY=...`.
5. Run `npm start`.
6. Open http://localhost:3000

## Important
- Never put your API key in `public/` or browser JavaScript.
- The API key is read only by the server from `.env`.
- Do not commit `.env` to Git.
- API usage is billed separately from a ChatGPT subscription. The app is free to use only if you, as the operator, cover API usage; add rate limits/abuse protection and a budget cap before making it public.
- Change `OPENAI_MODEL` in `.env` if you want to use another model available to your API project.
