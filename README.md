# Tambo Generative UI Showcase

A fully local Generative UI demo using [Tambo](https://tambo.co), a self-hosted Tambo backend, and [Ollama](https://ollama.com) running `llama3.3:70b`. No cloud dependencies for runtime LLM calls.

Tambo selects and renders React components from natural language. This project demonstrates:
- **Component selection** - the LLM picks the right component from 4 registered options
- **Simulated prop streaming** - skeleton states while waiting, then full render
- **Bidirectional state sync** - the TodoList component lets users edit state that the LLM can also modify

## Prerequisites

- **Docker** and **Docker Compose** (v2+)
- **Ollama** v0.20.2+ ([ollama.com](https://ollama.com))
- **Node.js** 18+
- **GitHub account** (for OAuth — one-time setup)

### Hardware Requirements

`llama3.3:70b` needs approximately 48GB+ of unified memory (Apple Silicon) or VRAM for acceptable response times (under 30 seconds).

**Quick check:** Run `ollama run llama3.3:70b "hello"` and time the response. If it takes over 30 seconds, use `qwen3:30b` instead (18GB, much faster due to its MoE architecture with only 3B active parameters).

## Setup

### 1. Clone and install

```bash
git clone <this-repo>
cd lab-tambo
npm install
```

### 2. Pull an Ollama model

```bash
ollama pull llama3.3:70b
# Or for faster inference on limited hardware:
# ollama pull qwen3:30b
```

### 3. Create a GitHub OAuth App

1. Go to [github.com/settings/developers](https://github.com/settings/developers)
2. Click **New OAuth App**
3. Set:
   - **Application name:** Tambo Local
   - **Homepage URL:** `http://localhost:8260`
   - **Authorization callback URL:** `http://localhost:8260/api/auth/callback/github`
4. Click **Register application**
5. Copy the **Client ID**
6. Generate and copy the **Client Secret**

### 4. Configure environment variables

```bash
cp docker.env.example docker.env
```

Edit `docker.env` and fill in:
- `GITHUB_CLIENT_ID` — from step 3
- `GITHUB_CLIENT_SECRET` — from step 3
- `API_KEY_SECRET` — generate with `openssl rand -base64 32`
- `PROVIDER_KEY_SECRET` — generate with `openssl rand -base64 32`
- `NEXTAUTH_SECRET` — generate with `openssl rand -base64 32`

Leave the `OPENAI_API_KEY`, `EXTRACTION_OPENAI_API_KEY`, and `FALLBACK_OPENAI_API_KEY` as `ollama` — these are dummy values since we configure Ollama as the LLM provider through the dashboard.

### 5. Start the stack

**Start Ollama** (must bind to all interfaces for Docker access):

```bash
# Option A: If using Ollama.app, quit it first, then:
OLLAMA_HOST=0.0.0.0 ollama serve

# Option B: Set permanently for Ollama.app:
launchctl setenv OLLAMA_HOST 0.0.0.0
# Then restart Ollama.app
```

> **Security note:** `OLLAMA_HOST=0.0.0.0` exposes Ollama to your local network. Revert to `127.0.0.1` when not using Docker, or configure your macOS firewall to block port 11434 from external access.

**Start the Tambo backend:**

```bash
docker compose up -d
```

Wait for all services to be healthy (postgres, minio, api, web). Check with:

```bash
docker compose ps
```

**Run database migrations** (first time only):

```bash
docker compose exec tambo_api npx drizzle-kit push
```

> Note: The exact migration command may vary depending on the Tambo image version. If the above doesn't work, try `docker compose exec tambo_api node dist/migrate.js` or check the container's available commands with `docker compose exec tambo_api ls dist/`.

**Start the Next.js app:**

```bash
npm run dev
```

### 6. First-run dashboard setup

1. Open [localhost:8260](http://localhost:8260) — the Tambo dashboard
2. Log in with GitHub
3. Create a new project (name it anything, e.g., "Local Showcase")
4. Go to **Settings > LLM Providers**
5. Add a provider:
   - **Type:** OpenAI Compatible
   - **Base URL:** `http://host.docker.internal:11434/v1`
   - **Model:** `llama3.3:70b` (or `qwen3:30b` if using the faster alternative)
   - **API Key:** `ollama`

   > **Important:** Use `host.docker.internal:11434`, NOT `localhost:11434`. The base URL is resolved from inside the Docker container, where `localhost` refers to the container itself.

6. Go to **Settings > API Keys** and create a new API key
7. Copy the key and add it to your `.env.local`:

```bash
cp .env.example .env.local
# Edit .env.local and set:
# NEXT_PUBLIC_TAMBO_API_KEY=<your-key-from-step-6>
```

8. Restart the Next.js dev server (`npm run dev`)

## Usage

Open [localhost:3000](http://localhost:3000) to access the chat interface.

### Sample prompts

Try these to see each component in action:

**Stats Card:**
- "Show me a stat card for monthly revenue of $1.2M with 12% growth"
- "Display the current active user count: 45,231 users, down 3.2%"

**Data Table:**
- "Show me a table of the top 5 programming languages by popularity"
- "Create a comparison table of React, Vue, and Angular with columns for stars, downloads, and release year"

**Chart:**
- "Show me a bar chart comparing Q1 vs Q2 vs Q3 revenue: $120K, $145K, $198K"
- "Plot monthly active users as a line chart: Jan 1000, Feb 1200, Mar 1500, Apr 1800"
- "Show a pie chart of market share: Chrome 65%, Safari 18%, Firefox 10%, Other 7%"

**Todo List:**
- "Create a todo list for my weekend errands"
- After a list is created: "Add 'buy groceries' to the list"

### Component selection validation

After all components are working, test selection accuracy with varied prompts. Send 8-10 prompts (2-3 per component type, including some ambiguous ones) and verify that at least 7/10 select the correct component.

If accuracy is below 70%, try:
1. More explicit prompts (e.g., "Use the chart component to show...")
2. Check that component descriptions in `src/lib/tambo.ts` are distinct enough
3. Consider reducing to 3 components (drop StatsCard) if discrimination is the issue

## Alternative Models

To switch from `llama3.3:70b` to `qwen3:30b`:

1. Pull the model: `ollama pull qwen3:30b`
2. Update the model name in the Tambo dashboard LLM provider settings
3. No code changes needed

**Avoid `qwen3.5:35b`** — Ollama's tool-calling pipeline is misconfigured for this model family (see [ollama/ollama#14493](https://github.com/ollama/ollama/issues/14493)).

## Troubleshooting

**"Failed to send message" / API unreachable:**
- Verify Tambo API is running: `docker compose ps` — the `tambo_api` service should be `healthy`
- Check the API key in `.env.local` matches the one from the dashboard
- Restart the Next.js dev server after changing `.env.local`

**Ollama unreachable from Docker:**
- Verify Ollama is running: `ollama list`
- Verify it's bound to `0.0.0.0`: `curl http://localhost:11434/api/tags` should return your models
- Check that the dashboard LLM provider uses `http://host.docker.internal:11434/v1` (not `localhost`)

**GitHub OAuth redirect mismatch:**
- Verify the callback URL in your GitHub OAuth app is exactly: `http://localhost:8260/api/auth/callback/github`
- Verify `NEXTAUTH_URL=http://localhost:8260` in `docker.env`

**Database not initialized:**
- Run `docker compose exec tambo_api npx drizzle-kit push`
- If the dashboard shows a blank page after login, the database schema is likely missing

**Slow responses (60+ seconds):**
- `llama3.3:70b` is a large model. Check available memory with `ollama ps`
- Switch to `qwen3:30b` for much faster inference
- Ensure no other GPU-intensive processes are running

**No component rendered (plain text response):**
- Ollama doesn't support `tool_choice` — the model may choose text over tool calls
- Try more explicit prompts: "Use the chart component to show..." or "Show me a stats card for..."
- Check `docker compose logs tambo_api` for tool call errors

## Architecture

```
Developer's Machine
├── Ollama (host, 0.0.0.0:11434)
│   └── llama3.3:70b
├── Docker Compose Stack
│   ├── tambo_api (port 8261) ──→ Ollama via host.docker.internal
│   ├── tambo_web (port 8260) — dashboard
│   ├── postgres (port 5433) — thread/state storage
│   └── minio (port 9000) — object storage
└── Next.js App (host, localhost:3000)
    └── TamboProvider
        ├── StatsCard (generative)
        ├── DataTable (generative)
        ├── Chart/Recharts (generative)
        └── TodoList (interactable, withTamboInteractable)
```

## Streaming Behavior

Ollama does not progressively stream tool call arguments like OpenAI. Tool calls arrive as a single chunk. The Vercel AI SDK simulates streaming by chunking the complete response to the client.

In practice: you'll see a **thinking indicator** → **complete component render** (not progressive prop fill-in). Components still use skeleton states for good UX.

## Links

- [Tambo Documentation](https://docs.tambo.co)
- [Tambo GitHub](https://github.com/tambo-ai/tambo)
- [Tambo Self-Hosting Guide](https://docs.tambo.co/guides/self-hosting)
- [Ollama](https://ollama.com)
- [Recharts](https://recharts.org)
