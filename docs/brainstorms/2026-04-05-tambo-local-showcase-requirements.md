---
date: 2026-04-05
topic: tambo-local-showcase
---

# Tambo Local Generative UI Showcase

## Problem Frame

A developer wants to evaluate Tambo's generative UI capabilities in a fully local environment — no cloud dependencies. The goal is to understand how Tambo selects and renders React components from natural language input, how prop streaming works, and how interactable components maintain state — all powered by a local Ollama instance running Llama 3.3 70B.

## Streaming Behavior

Ollama does not progressively stream tool call arguments the way OpenAI does. Even with native streaming support (added in v0.8.0), Ollama buffers the complete tool call and emits it as one chunk. The Vercel AI SDK Ollama provider uses **simulated streaming** — generating the full response first, then chunking it to the client.

This means component rendering will appear as: loading state → complete component (not progressive prop fill-in). This is an Ollama platform limitation, not a model limitation, and applies to all models.

## Requirements

**Tambo Self-Hosted Deployment**
- R1. Deploy the Tambo stack (API, dashboard, PostgreSQL, MinIO) via Docker Compose
- R2. Configure Tambo to use Ollama as an OpenAI-compatible provider with `llama3.3:70b` as the default model. Ollama runs on the host (not in Docker) to avoid GPU passthrough complexity; the Tambo containers reach it via `host.docker.internal:11434`
- R3. Use GitHub OAuth for Tambo dashboard authentication

**Chat Interface & SDK Integration**
- R4. Build a Next.js app with the Tambo React SDK (`@tambo-ai/react`) pointing at the self-hosted Tambo API via the `tamboUrl` prop
- R5. Include a chat interface where users type natural language requests and Tambo responds with rendered React components

**Component Registration**
- R6. Register at least 3 diverse generative components to demonstrate Tambo's component selection:
  - A data/stats card (e.g., weather card, metric card)
  - A data table with sortable columns
  - A chart or visualization (e.g., bar chart, pie chart)
- R7. Register at least 1 interactable component to demonstrate bidirectional state sync via `useTamboComponentState` (e.g., a todo list where user edits are reflected back to the Tambo thread)

**Streaming Resilience**
- R8. All components must handle undefined props gracefully during streaming (skeleton/loading states). Given simulated streaming, components will transition from fully undefined to fully populated — but skeleton states are still needed for the brief chunking period and for good UX patterns

**Developer Experience**
- R9. Provide a startup workflow: Ollama running on the host (with `OLLAMA_HOST=0.0.0.0`) + `docker compose up` for the Tambo stack + `npm run dev` for the Next.js app. Document as a clear sequence, not a single command
- R10. Document setup steps: GitHub OAuth app creation (with redirect URIs for `localhost`), environment variable configuration via `docker.env`, and first-run walkthrough (including Tambo dashboard project creation and LLM provider setup)

## Success Criteria

- The full stack runs locally with no external API calls (GitHub OAuth setup is a one-time prerequisite)
- A user can type a natural language message and see Tambo select and render the appropriate component
- Components display loading/skeleton states during generation, then render fully once the response arrives (simulated streaming)
- The interactable component demonstrates bidirectional state sync
- A new developer can get the project running by following the setup docs

## Scope Boundaries

- No production deployment or CI/CD — this is a local learning project
- No Tambo backend source code modifications — configuration only via environment variables and the Tambo dashboard UI
- No mobile/Expo support — Next.js only
- No Tambo Cloud usage — fully self-hosted
- No multiple LLM providers — Ollama with `llama3.3:70b` as primary (`qwen3:30b` as documented faster alternative)

## Key Decisions

- **Self-hosted Tambo over Tambo Cloud**: The user's primary goal is a fully local pipeline with no cloud dependencies
- **Next.js over Vite**: Best-documented path for Tambo, aligns with their ecosystem
- **Multi-component showcase over domain-specific app**: Maximizes exposure to Tambo's capabilities (component selection, prop streaming, interactable state) in a single project
- **GitHub OAuth**: Required by Tambo's auth system — lowest-friction option since the user already has a GitHub account
- **Ollama on host, not in Docker**: Avoids GPU passthrough complexity on macOS; Tambo containers reach it via `host.docker.internal`
- **3 generative + 1 interactable component**: Four total registrations are enough to demonstrate component selection without unnecessary build effort
- **`llama3.3:70b` as primary model**: Most reliable tool calling on Ollama. `qwen3:30b` is a documented faster alternative (MoE, only 3B active params). `qwen3.5:35b` should be avoided — its tool calling format is misconfigured in Ollama (issue #14493)
- **Simulated streaming accepted**: Ollama does not progressively stream tool call arguments. Components will show loading → complete render. This is a known platform limitation, not a blocker for learning Tambo's component model

## Dependencies / Assumptions

- Docker and Docker Compose are installed locally
- Ollama v0.20.2+ is installed on the host (upgraded from 0.17.7, confirmed)
- Ollama has `llama3.3:70b` model pulled (42 GB, confirmed available)
- Ollama must be started with `OLLAMA_HOST=0.0.0.0` so Docker containers can reach it (default `127.0.0.1` is unreachable from containers)
- User has a GitHub account for creating an OAuth app
- Ollama's OpenAI-compatible endpoint works with Tambo's `openai-compatible` provider type (verified in Tambo source code at `packages/backend/src/services/llm/ai-sdk-client.ts`)
- Tambo containers can reach host Ollama via `host.docker.internal` (standard Docker Desktop networking on macOS)
- Tambo's self-hosted backend supports GitHub OAuth configuration via environment variables without source code changes
- LLM provider configuration (base URL, model name) is done through the Tambo dashboard UI after initial deployment, not via environment variables

## Outstanding Questions

### Deferred to Planning
- [Affects R2][Needs research] Verify Tambo's `FALLBACK_OPENAI_API_KEY` requirement — Ollama doesn't need a real API key, but Tambo may reject an empty value. Determine if a dummy key (e.g., `ollama`) works
- [Affects R6][Needs research] Identify which chart library works best given simulated streaming (chart will receive all data at once, so progressive rendering is less of a concern)
- [Affects R7][Needs research] Confirm how `useTamboComponentState` works with Ollama — does bidirectional state sync require the LLM to be re-invoked, or is it handled client-side by the SDK?

## Next Steps

→ `/ce:plan` for structured implementation planning
