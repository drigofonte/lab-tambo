---
title: "feat: Build local Tambo Generative UI showcase with Ollama"
type: feat
status: active
date: 2026-04-05
origin: docs/brainstorms/2026-04-05-tambo-local-showcase-requirements.md
---

# feat: Build local Tambo Generative UI showcase with Ollama

## Overview

Build a fully local Generative UI showcase using the Tambo SDK, a self-hosted Tambo backend via Docker Compose, and Ollama running `llama3.3:70b`. The project demonstrates Tambo's component selection, simulated prop streaming, and bidirectional state sync — all without cloud dependencies.

## Problem Frame

A developer wants to evaluate Tambo's generative UI capabilities locally. They need to understand how Tambo selects and renders React components from natural language, how streaming behaves with local models, and how interactable components maintain state. GitHub OAuth is a one-time external prerequisite for the Tambo dashboard; all runtime LLM and API traffic stays local. (See origin: `docs/brainstorms/2026-04-05-tambo-local-showcase-requirements.md`)

## Requirements Trace

- R1. Deploy the Tambo stack (API, dashboard, PostgreSQL, MinIO) via Docker Compose
- R2. Configure Tambo to use Ollama as an OpenAI-compatible provider with `llama3.3:70b`
- R3. Use GitHub OAuth for Tambo dashboard authentication
- R4. Next.js app with Tambo React SDK pointing at self-hosted API
- R5. Chat interface: natural language → rendered React components
- R6. 3 generative components: stats card, data table, chart
- R7. 1 interactable component: todo list with bidirectional state sync
- R8. All components handle undefined props (skeleton/loading states)
- R9. Documented startup workflow (Ollama → Docker Compose → init-database → npm run dev)
- R10. Setup docs: GitHub OAuth, docker.env, dashboard config, first-run walkthrough

## Scope Boundaries

- No production deployment or CI/CD
- No Tambo backend source code modifications — configuration only
- No mobile/Expo — Next.js only
- No Tambo Cloud — fully self-hosted
- No multiple LLM providers — Ollama with `llama3.3:70b` primary, `qwen3:30b` documented alternative

## Context & Research

### Relevant Code and Patterns

**Tambo self-hosted stack** (from `tambo-ai/tambo` repo):
- 4 Docker services: `tambo_web` (port 8260), `tambo_api` (port 8261), `postgres` (port 5433), `minio` (ports 9000/9001)
- Database init via `./scripts/cloud/init-database.sh` after first `docker compose up`
- Three separate API key env vars: `OPENAI_API_KEY`, `EXTRACTION_OPENAI_API_KEY`, `FALLBACK_OPENAI_API_KEY` — all accept dummy values when using a custom provider
- GitHub OAuth needs: `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`

**Tambo React SDK patterns:**
- `TamboProvider` wraps the app with `apiKey`, `tamboUrl`, and `components` props (confirmed from docs and source code)
- `"use client"` required on all pages/components using Tambo hooks
- Component registration: `TamboComponent` type with `name`, `description`, `component`, `propsSchema` (Zod)
- Schema `.describe()` calls become LLM tool definitions — must include trigger conditions in descriptions
- `useTamboComponentState` syncs state to server without re-invoking LLM
- `useTamboThreadInput` provides `value`, `setValue`, `submit()` for chat input

**Tambo's own chart component** uses Recharts with this schema pattern:
- `type` enum (bar/line/pie) with usage guidance in `.describe()`
- `labels` array for x-axis
- `datasets` array of `{ label, data, color }` objects

### External References

- Tambo self-hosting quickstart: docs.tambo.co/guides/self-hosting/quickstart
- Tambo component registration: docs.tambo.co/guides/enable-generative-ui/register-components
- Tambo React SDK reference: docs.tambo.co/reference/react-sdk
- Recharts: recharts.org
- Ollama OpenAI compatibility: ollama.com/blog/openai-compatibility

## Key Technical Decisions

- **Recharts for chart component**: Tambo's own `@tambo-ai/ui-registry` Graph component uses it. Declarative React API, handles undefined data gracefully, animates on mount (see origin: R6)
- **Schemas co-located with components**: Export `PropsSchema` and component from the same file. Simpler than separate schema files for a 4-component project
- **Central registration in `src/lib/tambo.ts`**: Single file imports all components and schemas, exports `TamboComponent[]` array
- **Use pre-built Tambo Docker images from GHCR**: Tambo publishes `ghcr.io/tambo-ai/tambo-api-server` and `ghcr.io/tambo-ai/tambo-web-server` to GitHub Container Registry (multi-arch: amd64/arm64). This eliminates the need to clone the Tambo repo or build from source. Write a standalone `docker-compose.yml` that pulls these images, adds `extra_hosts`, and configures environment variables. Pin to a specific image tag (e.g., `api-v0.144.5`) for reproducibility
- **Database init via Docker exec**: Run database migrations inside the API container after first startup. Documented directly in README
- **All three OpenAI API keys set to dummy `"ollama"` string**: Tambo validates non-empty but doesn't call OpenAI when a custom provider is configured per-project

## Open Questions

### Resolved During Planning

- **`FALLBACK_OPENAI_API_KEY` with Ollama**: Dummy value `"ollama"` works. There are three separate key vars — all need dummy values. The dashboard-configured provider is the only one used at runtime for user messages.
- **Chart library**: Recharts — matches Tambo's own component library. Data arrives as complete JSON (simulated streaming), Recharts handles this naturally with mount animation.
- **`useTamboComponentState` and LLM re-invocation**: State changes do NOT re-invoke the LLM. State syncs to server, becomes available as context for the next user message. Todo list checkbox toggles are instant — no inference latency.
- **`OLLAMA_HOST` on macOS**: For Ollama.app, must set via `launchctl setenv OLLAMA_HOST 0.0.0.0` and restart, or quit the app and run `OLLAMA_HOST=0.0.0.0 ollama serve` in terminal.
- **`TamboProvider` prop name**: Confirmed as `tamboUrl` (not `apiUrl`) from official docs at docs.tambo.co/reference/react-sdk/providers and Tambo's own source code. The requirements doc was correct.
- **Database initialization**: Required step `./scripts/cloud/init-database.sh` after first Docker Compose startup. Without it, the dashboard has no schema and login fails.

### Deferred to Implementation

- **`EXTRACTION_OPENAI_API_KEY` behavior**: May power an internal extraction pipeline that calls OpenAI directly. If it does, this breaks the "no external API calls" constraint. Verify empirically by checking network traffic after startup.
- **Ollama tool-calling reliability**: Test with the first registered component. If `llama3.3:70b` selects the wrong component or produces invalid props more than ~20% of the time, add more explicit `.describe()` guidance or simplify schemas.
- **Dashboard project creation flow**: Exact UI steps for creating a project, generating an API key, and configuring the LLM provider need to be captured during first-run. Document screenshots or step-by-step instructions in the README.

## High-Level Technical Design

> *This illustrates the intended approach and is directional guidance for review, not implementation specification. The implementing agent should treat it as context, not code to reproduce.*

```
┌─────────────────────────────────────────────────────────────┐
│                    Developer's Machine                       │
│                                                              │
│  ┌──────────────────┐     ┌──────────────────────────────┐  │
│  │   Ollama (host)   │     │     Docker Compose Stack     │  │
│  │  0.0.0.0:11434    │◄────│                              │  │
│  │  llama3.3:70b     │     │  ┌─────────┐  ┌──────────┐  │  │
│  └──────────────────┘     │  │ tambo_api│  │tambo_web │  │  │
│          ▲                 │  │  :8261   │  │  :8260   │  │  │
│          │                 │  └────┬────┘  └──────────┘  │  │
│          │                 │       │                      │  │
│   host.docker.internal     │  ┌────┴────┐  ┌──────────┐  │  │
│                            │  │postgres │  │  minio   │  │  │
│                            │  │  :5433  │  │  :9000   │  │  │
│                            │  └─────────┘  └──────────┘  │  │
│                            └──────────────────────────────┘  │
│                                    ▲                         │
│  ┌──────────────────────────┐      │                         │
│  │  Next.js App (host)       │      │                         │
│  │  localhost:3000           │──────┘                         │
│  │                           │  API calls to localhost:8261   │
│  │  TamboProvider            │                                │
│  │   ├─ StatsCard            │                                │
│  │   ├─ DataTable            │                                │
│  │   ├─ Chart (Recharts)     │                                │
│  │   └─ TodoList (interact.) │                                │
│  └──────────────────────────┘                                │
└─────────────────────────────────────────────────────────────┘
```

**Message flow:**
1. User types in chat → SDK sends message to `tambo_api` at `localhost:8261`
2. `tambo_api` converts registered components into tool definitions, forwards to Ollama at `host.docker.internal:11434/v1/chat/completions`
3. Ollama runs `llama3.3:70b` inference, returns a tool call with component name + JSON props
4. SDK receives response, matches component by `name`, renders with streamed props
5. Components show skeleton → full render (simulated streaming)

## Implementation Units

- [ ] **Unit 1: Next.js project scaffolding**

**Goal:** Create the Next.js application with all dependencies and directory structure.

**Requirements:** R4

**Dependencies:** None

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `next.config.ts`
- Create: `src/app/layout.tsx`
- Create: `src/app/page.tsx`
- Create: `.env.example`
- Create: `.env.local` (gitignored)

**Approach:**
- Use `create-next-app` with App Router, TypeScript, Tailwind CSS, `src/` directory
- Install: `@tambo-ai/react`, `zod`, `recharts`
- Create `.env.example` with `NEXT_PUBLIC_TAMBO_API_KEY` and `NEXT_PUBLIC_TAMBO_API_URL` (default `http://localhost:8261`)
- Root layout with basic metadata; home page redirects to `/chat`

**Patterns to follow:**
- Next.js 15 App Router conventions
- `.env.example` pattern (already carved out in `.gitignore`)

**Test expectation:** none — scaffolding only, verified by `npm run dev` starting without errors

**Verification:**
- `npm run dev` starts the development server
- Navigating to `localhost:3000` shows the app

---

- [ ] **Unit 2: Docker Compose infrastructure**

**Goal:** Set up the Tambo backend stack with Ollama connectivity and documented configuration.

**Requirements:** R1, R2, R3

**Dependencies:** None (parallel with Unit 1)

**Files:**
- Create: `docker-compose.yml` (standalone, using pre-built GHCR images)
- Create: `docker.env.example` (template with all required variables documented)
- Modify: `.gitignore` (add `docker.env` — the filename doesn't match the `.env.*` glob pattern)

**Approach:**
- Write a standalone `docker-compose.yml` that pulls pre-built images from GHCR:
  - `ghcr.io/tambo-ai/tambo-api-server:<pinned-tag>` (e.g., `api-v0.144.5`)
  - `ghcr.io/tambo-ai/tambo-web-server:<pinned-tag>` (e.g., `web-v0.133.0`)
  - `postgres:17` and `minio/minio:latest` (same as upstream)
- Add `extra_hosts: ["host.docker.internal:host-gateway"]` to the API service for Ollama connectivity
- Bind database and MinIO ports to `127.0.0.1` only (e.g., `127.0.0.1:5433:5432`) to avoid LAN exposure
- Create `docker.env.example` with all required variables, grouped and commented:
  - Database: `POSTGRES_PASSWORD`
  - Security: `API_KEY_SECRET`, `PROVIDER_KEY_SECRET`, `NEXTAUTH_SECRET` (include `openssl rand -base64 32` generation command in comments)
  - Auth: `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `NEXTAUTH_URL=http://localhost:8260`
  - LLM (dummy): `OPENAI_API_KEY=ollama`, `EXTRACTION_OPENAI_API_KEY=ollama`, `FALLBACK_OPENAI_API_KEY=ollama`
- Database init: after first `docker compose up`, run migrations via `docker compose exec tambo_api <migration-command>`. The exact command depends on the pre-built image's entrypoint — inspect the container to find the migration script path
- Note: `extra_hosts` is automatic on macOS Docker Desktop but added for Linux portability
- After `docker compose up` succeeds, verify no outbound calls to `api.openai.com` by monitoring network traffic briefly. This confirms the dummy API keys don't trigger real OpenAI requests. If they do, the "fully local" constraint is broken and must be resolved before proceeding to Unit 3

**Patterns to follow:**
- Tambo's upstream `docker-compose.yml` and `docker.env.example` as reference for service definitions, health checks, and dependencies

**Test expectation:** none — infrastructure setup, verified by containers starting successfully

**Verification:**
- `docker compose up` pulls images and starts all 4 services without errors
- Database migrations complete successfully
- Dashboard at `localhost:8260` shows the login page
- No outbound traffic to `api.openai.com` detected

---

- [ ] **Unit 3: Tambo SDK integration and chat interface**

**Goal:** Wire up `TamboProvider` and build the chat interface with message display and input.

**Requirements:** R4, R5, R8

**Dependencies:** Unit 1 (Next.js app exists), Unit 2 (Tambo API is running)

**Files:**
- Create: `src/lib/tambo.ts` (component registration — empty array initially)
- Create: `src/app/chat/page.tsx` (chat page with TamboProvider)
- Create: `src/components/chat/message-thread.tsx` (message display with component rendering)
- Create: `src/components/chat/chat-input.tsx` (input using `useTamboThreadInput`)

**Approach:**
- `src/lib/tambo.ts` exports `tamboComponents: TamboComponent[]` — starts empty, populated as components are built
- Chat page is a `"use client"` page wrapping content in `TamboProvider` with `apiKey`, `tamboUrl`, `userKey` (static string for the showcase), and `components` props
- Message thread iterates `messages` from `useTambo()`, renders text blocks as text and component blocks via Tambo's component matching
- Chat input uses `useTamboThreadInput` for `value`, `setValue`, `submit()`
- Show a thinking/loading indicator when `isStreaming` is true (covers the Ollama inference wait time)
- Handle the case where Ollama returns text with no tool call — render as plain text message
- Wrap chat content in a React error boundary or use SDK error callbacks to display a user-facing error message when the Tambo API is unreachable (prevents blank screen crashes)

**Patterns to follow:**
- Tambo quickstart chat page pattern
- `"use client"` directive on all Tambo-connected components

**Test scenarios:**
- Happy path: Send a text message, verify it appears in the message thread
- Happy path: Receive a text-only response (no component), verify it renders as plain text
- Edge case: Empty message submission is prevented
- Error path: API unreachable — verify error state is displayed, not a crash
- Edge case: Long inference wait — verify thinking indicator remains visible

**Verification:**
- Chat interface renders at `localhost:3000/chat`
- Can send a message and see a response (even if just text, before components are registered)
- Thinking indicator shows during Ollama inference

---

- [ ] **Unit 4: Generative component — Stats Card**

**Goal:** Build the first generative component and validate the end-to-end pipeline (message → Ollama → component render).

**Requirements:** R6, R8

**Dependencies:** Unit 3 (chat interface works)

**Files:**
- Create: `src/components/generative/stats-card.tsx` (component + Zod schema)
- Modify: `src/lib/tambo.ts` (add StatsCard registration)

**Approach:**
- Zod schema with fields: `title` (string), `value` (string or number), `change` (number, optional — percentage change), `trend` (enum: up/down/neutral, optional), `description` (string, optional)
- All `.describe()` calls include examples and usage guidance
- Component description includes "Use when..." trigger: "Use when the user asks about a metric, statistic, KPI, or single data point"
- Skeleton state when all props are undefined; field-level `?? "--"` fallbacks for partial
- Style with Tailwind — card with large value display, optional trend indicator

**Execution note:** This is the first component to validate the full pipeline. After registration, send test prompts like "Show me a stat card for revenue of $1.2M with 12% growth" and verify Ollama selects this component with valid props.

**Patterns to follow:**
- Tambo's smoketest component skeleton pattern: top-level `if (!props.title)` guard
- Zod `.describe()` on every field

**Test scenarios:**
- Happy path: Ask "Show me a metric card for monthly revenue of $50,000" → StatsCard renders with correct values
- Happy path: Ask about a stat with trend → trend indicator displays correctly
- Edge case: Ollama provides partial props (no trend) → component renders without trend indicator
- Edge case: All props undefined before response arrives → skeleton state displays, then full render on response (atomic delivery, not progressive)
- Error path: Ollama provides props that don't match schema → graceful fallback

**Verification:**
- Sending a stats-related prompt renders the StatsCard component
- Component shows skeleton during loading, then full render
- Optional fields display correctly when present and degrade when absent

---

- [ ] **Unit 5: Generative component — Data Table**

**Goal:** Build a data table component with sortable columns.

**Requirements:** R6, R8

**Dependencies:** Unit 3 (chat interface works)

**Files:**
- Create: `src/components/generative/data-table.tsx` (component + Zod schema)
- Modify: `src/lib/tambo.ts` (add DataTable registration)

**Approach:**
- Zod schema: `title` (string, optional), `columns` (array of `{ key: string, label: string }`), `rows` (array of `Record<string, string | number>`)
- `.describe()` with clear examples: "columns define the table headers, rows are objects keyed by column key"
- Component description: "Use when the user asks to see data in a table, list, comparison, or spreadsheet format"
- Client-side column sorting via header click (local state, not Tambo state)
- Skeleton: animated placeholder rows

**Patterns to follow:**
- Same skeleton/fallback pattern as StatsCard
- Standard HTML table with Tailwind styling

**Test scenarios:**
- Happy path: Ask "Show me a table of the top 5 programming languages by popularity" → DataTable renders with correct columns and rows
- Happy path: Click column header → rows sort by that column
- Edge case: Single-column table → renders correctly
- Edge case: Empty rows array → shows "No data" message
- Edge case: All props undefined → skeleton state

**Verification:**
- Table-related prompts render the DataTable component
- Column sorting works interactively
- Skeleton state displays during loading

---

- [ ] **Unit 6: Generative component — Chart**

**Goal:** Build a chart component using Recharts that supports bar, line, and pie chart types.

**Requirements:** R6, R8

**Dependencies:** Unit 1 (Recharts installed), Unit 3 (chat interface works)

**Files:**
- Create: `src/components/generative/chart.tsx` (component + Zod schema)
- Modify: `src/lib/tambo.ts` (add Chart registration)

**Approach:**
- Zod schema following Tambo's own Graph component pattern:
  - `type`: enum (bar, line, pie) with `.describe("Use bar for comparisons, line for trends, pie for proportions")`
  - `title` (string, optional)
  - `labels`: array of strings for x-axis/pie segments
  - `datasets`: array of `{ label: string, data: number[], color?: string }`
- Recharts renders based on `type`:
  - bar → `BarChart` with `Bar` per dataset
  - line → `LineChart` with `Line` per dataset
  - pie → `PieChart` with `Pie` (first dataset only)
- Wrap in `ResponsiveContainer` for sizing
- Skeleton: animated placeholder box with "Generating chart..." text
- Component description: "Use when the user asks for a visualization, chart, graph, or visual representation of data"

**Patterns to follow:**
- Tambo's `@tambo-ai/ui-registry` Graph component schema structure
- Recharts declarative component API

**Test scenarios:**
- Happy path: Ask "Show me a bar chart comparing Q1 vs Q2 revenue" → BarChart renders
- Happy path: Ask "Plot monthly active users as a line chart" → LineChart renders
- Happy path: Ask "Show a pie chart of market share" → PieChart renders
- Edge case: Single data point → chart renders (not an empty chart)
- Edge case: No color specified in dataset → Recharts uses default palette
- Edge case: All props undefined → skeleton state

**Verification:**
- Chart-related prompts render the correct chart type
- Charts animate on mount (Recharts default behavior)
- All three chart types render correctly

---

- [ ] **Unit 7: Interactable component — Todo List**

**Goal:** Build a todo list component that demonstrates bidirectional state sync via `useTamboComponentState`.

**Requirements:** R7, R8

**Dependencies:** Unit 3 (chat interface works)

**Files:**
- Create: `src/components/interactable/todo-list.tsx` (component + Zod schema)
- Modify: `src/lib/tambo.ts` (add TodoList registration)

**Approach:**
- Zod schema: `title` (string, optional), `items` (array of `{ text: string, completed: boolean }`)
- Wrap the component with `withTamboInteractable` — this is required for the LLM to modify the existing component via follow-up messages. It registers `update_component_props_` and `update_component_state_` tools that the LLM can call to modify the rendered TodoList in-place
- Use `useTamboComponentState("todoItems", initialItems)` inside the wrapped component for user-editable state (checked/unchecked) that is also visible to the LLM
- User interactions: toggle completion, add new item via inline input, remove item
- State changes sync to Tambo thread without LLM re-invocation — instant UI updates
- The LLM can modify the list via follow-up messages (e.g., "add 'buy milk' to the list") by calling the registered update tools — this modifies the existing component, not creating a new one
- Component description: "Use when the user asks to create, manage, or track a list of tasks, todos, or items"
- Skeleton: animated placeholder list items

**Patterns to follow:**
- Tambo's `withTamboInteractable` HOC documentation (for tool registration + context)
- Tambo's `useTamboComponentState` hook (for user-editable state inside interactable components)
- Same skeleton/fallback pattern as other components

**Test scenarios:**
- Happy path: Ask "Create a todo list for my weekend" → TodoList renders with LLM-generated items
- Happy path: Toggle a todo item → checkbox updates instantly (no inference delay)
- Happy path: Add a new item via inline input → item appears in list
- Happy path: Send follow-up "add 'clean garage' to the list" → LLM modifies the todo list
- Integration: Toggle an item, then send a new message referencing the list → LLM sees the updated state
- Edge case: Empty items array → shows empty state with "Add your first item" prompt
- Edge case: All props undefined → skeleton state

**Verification:**
- Todo-related prompts render the TodoList component
- User edits are instant (no LLM round-trip)
- Follow-up messages can reference and modify the list state

---

- [ ] **Unit 8: Setup documentation**

**Goal:** Write a comprehensive README that guides a new developer from zero to running the full stack.

**Requirements:** R9, R10

**Dependencies:** All other units (need to verify the complete flow)

**Files:**
- Modify: `README.md`

**Approach:**
- Sections:
  1. **Prerequisites**: Docker, Ollama v0.20.2+, Node.js 18+, GitHub account
  1b. **Hardware Requirements**: `llama3.3:70b` needs ~48GB+ unified memory (Apple Silicon) or VRAM for acceptable latency (<30s). On insufficient hardware, use `qwen3:30b` instead (18GB, much faster due to MoE architecture)
  2. **GitHub OAuth Setup**: Step-by-step with exact callback URL (`http://localhost:8260/api/auth/callback/github`)
  3. **Environment Configuration**: Copy `docker.env.example`, fill in OAuth credentials and secrets
  4. **Startup Sequence**: (1) Start Ollama with `OLLAMA_HOST=0.0.0.0`, (2) `docker compose up` (pulls pre-built GHCR images), (3) `docker compose exec tambo_api <migration-command>`, (4) `npm run dev`
  4b. **Hardware Check**: Run `ollama run llama3.3:70b "hello"` — if response takes over 30 seconds, switch to `qwen3:30b`
  5. **First-Run Dashboard Setup**: Log in, create project, configure LLM provider (exact base URL: `http://host.docker.internal:11434/v1`, model: `llama3.3:70b`, API key: `ollama`), copy API key to `.env.local`
  6. **Usage Examples**: Sample prompts that trigger each component, plus a cross-cutting validation section: 8-10 varied prompts (2-3 per component type, including ambiguous ones) to test component selection accuracy. Define minimum threshold (e.g., 7/10 correct)
  7. **Alternative Models**: How to switch to `qwen3:30b` (faster) with warning about `qwen3.5:35b`
  8. **Troubleshooting**: Common issues (Ollama unreachable, OAuth redirect mismatch, database not initialized)
  9. **Security Note**: Warn that `OLLAMA_HOST=0.0.0.0` exposes Ollama to the LAN — revert to `127.0.0.1` when not using Docker, or use macOS firewall
- Explicit warning: use `host.docker.internal:11434` not `localhost:11434` for the LLM base URL

**Test expectation:** none — documentation only

**Verification:**
- A developer unfamiliar with the project can follow the README and get the full stack running
- All sample prompts in the README produce the expected component

## System-Wide Impact

- **Interaction graph:** User message → SDK → Tambo API → Ollama → response → SDK → component render. For interactable components: user edit → `useTamboComponentState` → server sync (no LLM call). Follow-up message → LLM sees updated state.
- **Error propagation:** Ollama unreachable → Tambo API returns streaming error → SDK surfaces error in message thread. Invalid tool call JSON → component fails to render → should show text fallback. Unrecognized component name from Ollama → verify SDK behavior during Unit 3 (likely falls back to text rendering).
- **State lifecycle risks:** Thread state persists server-side. If Tambo stack restarts, threads are in PostgreSQL. If Ollama is slow (70B inference), the UI must show a thinking indicator for potentially 60+ seconds.
- **API surface parity:** Not applicable — single frontend consumer.
- **Integration coverage:** The critical integration path is message → Tambo API → Ollama tool call → component render. This must be tested manually with real prompts after each component registration.
- **Unchanged invariants:** Tambo's backend code is not modified. All customization is via environment variables and dashboard UI configuration.

## Risks & Dependencies

| Risk | Mitigation |
|------|------------|
| `llama3.3:70b` tool-calling unreliable with 4+ registered components | Two-phase validation: (1) Test with Unit 4 alone to confirm tool calls work at all. (2) After all 4 components registered, run 8-10 varied prompts (2-3 per type) and measure selection accuracy. If below 70% correct, try improving `.describe()` triggers first; if still failing, reduce to 3 components (drop StatsCard, keep DataTable/Chart/TodoList) |
| `EXTRACTION_OPENAI_API_KEY` may make real external API calls | Verify network traffic after startup. If it does, this breaks the "fully local" constraint — may need to point it at Ollama too or find a config override |
| `TamboProvider` requires `userToken` or `userKey` prop | Confirmed from docs — one of these is required for user identification. Use a static `userKey` for the showcase |
| 70B inference latency (10-60+ seconds) | Thinking indicator in UI. Document that `qwen3:30b` is faster. No timeout — let Ollama complete |
| Ollama tool calls arrive as single chunk (simulated streaming) | Accepted limitation. Components still need skeleton states for the brief chunking period and good UX patterns |

## Sources & References

- **Origin document:** [docs/brainstorms/2026-04-05-tambo-local-showcase-requirements.md](docs/brainstorms/2026-04-05-tambo-local-showcase-requirements.md)
- Tambo self-hosting: docs.tambo.co/guides/self-hosting/quickstart
- Tambo component registration: docs.tambo.co/guides/enable-generative-ui/register-components
- Tambo React SDK: docs.tambo.co/reference/react-sdk
- Tambo GitHub repo: github.com/tambo-ai/tambo
- Recharts: recharts.org
- Ollama OpenAI compatibility: ollama.com/blog/openai-compatibility
- Ollama tool-calling issues: github.com/ollama/ollama/issues/9092, github.com/ollama/ollama/issues/14493
