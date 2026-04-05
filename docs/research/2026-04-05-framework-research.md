---
date: 2026-04-05
topic: tambo-local-showcase-framework-research
---

# Framework Research: Tambo Self-Hosted + Next.js + Ollama

Research findings for a fully local Tambo Generative UI showcase project.

---

## 1. Tambo Self-Hosting Setup

### 1.1 Architecture

Three core services plus object storage:

| Service    | Stack        | Container Port | Host Port | Purpose                        |
|------------|-------------|----------------|-----------|--------------------------------|
| web        | Next.js      | 3000           | 8260      | Dashboard and user interface   |
| api        | NestJS       | 3000           | 8261      | REST API for client requests   |
| postgres   | PostgreSQL 17| 5432           | 5433      | Database                       |
| minio      | MinIO        | 9000/9001      | 9000/9001 | S3-compatible object storage   |

### 1.2 Docker Compose Services (verbatim from repo)

```yaml
volumes:
  tambo_postgres_data:
  minio_data:

services:
  minio:
    image: minio/minio:latest
    container_name: tambo_minio
    command: server /data --console-address ":9001"
    environment:
      MINIO_ROOT_USER: minioadmin
      MINIO_ROOT_PASSWORD: minioadmin
    volumes:
      - minio_data:/data
    ports:
      - "9000:9000"
      - "9001:9001"
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:9000/minio/health/ready"]
      interval: 5s
      timeout: 5s
      retries: 5
    restart: unless-stopped

  postgres:
    image: postgres:17
    container_name: tambo_postgres
    restart: unless-stopped
    env_file:
      - ./docker.env
    environment:
      POSTGRES_DB: ${POSTGRES_DB:-tambo}
      POSTGRES_USER: ${POSTGRES_USER:-postgres}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-postgres}
      PGDATA: /var/lib/postgresql/data/pgdata
    volumes:
      - tambo_postgres_data:/var/lib/postgresql/data
    ports:
      - "5433:5432"
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER:-postgres} -d ${POSTGRES_DB:-tambo}"]
      interval: 8s
      timeout: 5s
      retries: 4
      start_period: 20s

  web:
    image: tambo-web:latest
    env_file:
      - ./docker.env
    build:
      context: .
      dockerfile: apps/web/Dockerfile
      args:
        NODE_ENV: ${NODE_ENV:-production}
    container_name: tambo_web
    ports:
      - "8260:3000"
    # (env vars omitted for brevity - see docker.env.example below)
    depends_on:
      postgres:
        condition: service_healthy
      api:
        condition: service_healthy
    restart: unless-stopped

  api:
    image: tambo-api:latest
    env_file:
      - ./docker.env
    build:
      context: .
      dockerfile: apps/api/Dockerfile
      args:
        NODE_ENV: ${NODE_ENV:-production}
    container_name: tambo_api
    ports:
      - "8261:3000"
    # (env vars omitted for brevity - see docker.env.example below)
    depends_on:
      postgres:
        condition: service_healthy
    restart: unless-stopped
```

Key observations:
- The `web` service depends on both `postgres` (healthy) and `api` (healthy).
- The `api` service depends only on `postgres` (healthy).
- The `api` service receives `FALLBACK_OPENAI_API_KEY` with a `:-` empty-string default: `FALLBACK_OPENAI_API_KEY=${FALLBACK_OPENAI_API_KEY:-}`. This means the service will start even if the variable is empty.
- Both `web` and `api` load from `docker.env` via `env_file`, then override specific vars in the `environment` block.

### 1.3 docker.env.example (verbatim from repo)

```bash
# ========================================
# TAMBO DOCKER ENVIRONMENT VARIABLES
# ========================================

# POSTGRESQL CONFIGURATION
POSTGRES_PASSWORD=postgres
POSTGRES_DB=tambo
POSTGRES_USER=postgres

# API Keys
API_KEY_SECRET=your-api-key-secret-32-characters-long
PROVIDER_KEY_SECRET=your-provider-key-secret-32-characters-long

# OpenAI Configuration
OPENAI_API_KEY=your-openai-api-key
EXTRACTION_OPENAI_API_KEY=your-extraction-openai-api-key
FALLBACK_OPENAI_API_KEY=your-fallback-openai-api-key

# Tambo API Configuration
NEXT_PUBLIC_TAMBO_API_URL=http://localhost:8261
NEXT_PUBLIC_TAMBO_API_KEY=your-tambo-api-key
NEXT_PUBLIC_TAMBO_DASH_KEY=your-tambo-dash-key

# Analytics (optional)
NEXT_PUBLIC_POSTHOG_HOST=https://app.posthog.com
NEXT_PUBLIC_POSTHOG_KEY=your-posthog-key
POSTHOG_API_KEY=your-posthog-api-key
POSTHOG_HOST=https://app.posthog.com

# Langfuse (optional)
LANGFUSE_PUBLIC_KEY=your-langfuse-public-key
LANGFUSE_SECRET_KEY=your-langfuse-secret-key
LANGFUSE_HOST=https://cloud.langfuse.com

# Email Service (optional for local dev)
RESEND_API_KEY=your-resend-api-key
RESEND_AUDIENCE_ID=your-resend-audience-id
EMAIL_FROM_DEFAULT=your-email-from-default@foo.bar
EMAIL_FROM_PERSONAL=your-email-from-support@foo.bar
EMAIL_REPLY_TO_PERSONAL=your-email-from-no-reply@foo.bar
EMAIL_REPLY_TO_SUPPORT=your-email-reply-to-support@foo.bar

# Whitelabeling (optional)
TAMBO_WHITELABEL_ORG_NAME=""
TAMBO_WHITELABEL_ORG_LOGO=""

# Slack (optional)
SLACK_OAUTH_TOKEN=your-slack-oauth-token
SLACK_TEAM_ID=your-slack-team-id
INTERNAL_SLACK_USER_ID=your-internal-slack-user-id

# Auth & Security
DISALLOWED_EMAIL_DOMAINS=example.com
ALLOWED_LOGIN_DOMAIN=
NEXTAUTH_SECRET=your-nextauth-secret
NEXTAUTH_URL=http://localhost:8260
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GITHUB_CLIENT_ID=your-github-client-id
GITHUB_CLIENT_SECRET=your-github-client-secret

# Misc
WEATHER_API_KEY=your-weather-api-key
ALLOW_LOCAL_MCP_SERVERS=true
GITHUB_TOKEN=your-github-token
NODE_ENV=production

# Sentry (optional)
SENTRY_DSN=https://your-key@your-org.ingest.sentry.io/your-project-id
NEXT_PUBLIC_SENTRY_DSN=
NEXT_PUBLIC_SENTRY_ORG=
NEXT_PUBLIC_SENTRY_PROJECT=
```

### 1.4 FALLBACK_OPENAI_API_KEY Analysis

**What it does**: Per the environment variable docs, this is the "Default OpenAI key when projects don't have custom keys." When a Tambo project does not have its own provider configured through the dashboard, the API service falls back to this key for LLM calls.

**Can it be a dummy value?** The docker-compose.yml uses `${FALLBACK_OPENAI_API_KEY:-}` (empty-string default), so the service will start with any value or no value. However, this key is used only when a project lacks its own configured provider. Since this project will configure Ollama as an OpenAI-compatible provider through the dashboard (per-project), the fallback key is never actually used for LLM calls. Setting it to a dummy value like `not-needed-using-ollama` is safe -- the API will start, and all LLM traffic will route through the per-project Ollama configuration instead.

**The three OpenAI key variables**:
- `OPENAI_API_KEY`: Primary key for generation (used by the API service directly)
- `EXTRACTION_OPENAI_API_KEY`: Used for internal extraction tasks
- `FALLBACK_OPENAI_API_KEY`: Default when projects have no custom provider configured

### 1.5 Authentication Configuration

Two mutually exclusive modes:
1. **OAuth** (Google and/or GitHub) -- activated by setting the corresponding `CLIENT_ID`/`CLIENT_SECRET` env vars
2. **Email login** via Resend magic links -- only works when no OAuth is configured

For this project: set `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` in `docker.env`. The `NEXTAUTH_URL` must be `http://localhost:8260` for local development. The GitHub OAuth app's callback URL should be `http://localhost:8260/api/auth/callback/github`.

### 1.6 Configuring Ollama as an OpenAI-Compatible Provider (Dashboard)

This is done through the Tambo dashboard UI, not via environment variables:

1. Access the dashboard at `http://localhost:8260`
2. Log in via GitHub OAuth
3. Create a new project (or use the default one)
4. Navigate to **Settings** -> **LLM Providers**
5. Choose **"OpenAI Compatible"** from the provider dropdown
6. Enter the model identifier: `llama3.3:70b`
7. Enter the base URL: `http://host.docker.internal:11434/v1` (Tambo appends `/chat/completions` automatically)
8. For API key: enter `ollama` (Ollama's OpenAI-compatible endpoint accepts any non-empty string)
9. Save the configuration

Important: the base URL must NOT include `/chat/completions` -- Tambo appends that path automatically.

### 1.7 Project Creation and API Key Generation

After logging into the dashboard at `http://localhost:8260`:
1. The dashboard presents project management -- create a new project or use the auto-created one
2. Within the project, navigate to API keys / settings to generate a Tambo API key
3. This API key is what the Next.js frontend uses in the `TamboProvider` `apiKey` prop
4. The key is encrypted at rest using `API_KEY_SECRET` from docker.env

### 1.8 Setup Scripts

```bash
git clone https://github.com/tambo-ai/tambo.git
./scripts/cloud/tambo-setup.sh     # Generates docker.env from docker.env.example
./scripts/cloud/tambo-start.sh     # Builds and starts Docker Compose
./scripts/cloud/init-database.sh   # Runs database migrations
```

---

## 2. @tambo-ai/react SDK

### 2.1 Installation

```bash
npm install @tambo-ai/react
```

### 2.2 TamboProvider

The root provider that enables all Tambo functionality:

```tsx
import { TamboProvider } from "@tambo-ai/react";

<TamboProvider
  apiKey={process.env.NEXT_PUBLIC_TAMBO_API_KEY!}
  userKey="local-user"
  tamboUrl="http://localhost:8261"   // Points to self-hosted API
  components={components}
  tools={tools}
>
  <App />
</TamboProvider>
```

**Full props table**:

| Prop                       | Type                                          | Required | Purpose                                           |
|---------------------------|-----------------------------------------------|----------|---------------------------------------------------|
| `apiKey`                   | `string`                                       | Yes      | Tambo API key (from dashboard)                    |
| `userToken`                | `string`                                       | No*      | OAuth token for user auth                         |
| `userKey`                  | `string`                                       | No*      | Unique user identifier                            |
| `tamboUrl`                 | `string`                                       | No       | Custom backend URL for self-hosted                |
| `environment`              | `string`                                       | No       | Environment designation                           |
| `components`               | `TamboComponent[]`                             | No       | Components available to the AI                    |
| `tools`                    | `TamboTool[]`                                  | No       | Tools available to the AI                         |
| `mcpServers`               | `(McpServerInfo \| string)[]`                  | No       | MCP server connections                            |
| `contextHelpers`           | `ContextHelpers`                               | No       | Functions providing context to the AI             |
| `initialMessages`          | `InitialInputMessage[]`                        | No       | Pre-loaded messages for new threads               |
| `autoGenerateThreadName`   | `boolean`                                      | No       | Auto-name threads (default: `true`)               |
| `autoGenerateNameThreshold`| `number`                                       | No       | Messages before naming (default: `3`)             |

*Exactly one of `userToken` or `userKey` must be provided.

**The `tamboUrl` prop** is the key for self-hosted deployments. It points the SDK at your self-hosted API instead of Tambo Cloud. For this project: `http://localhost:8261`.

### 2.3 TamboComponent Type

```typescript
interface TamboComponent {
  name: string;                           // Unique identifier
  description: string;                    // Description for AI understanding
  component: ComponentType<any>;          // The React component
  propsSchema?: SupportedSchema;          // Zod schema for props (becomes LLM tool definition)
  loadingComponent?: ComponentType<any>;  // Shown during loading/streaming
  associatedTools?: TamboTool[];          // Related tools
  annotations?: ToolAnnotations;          // Behavior annotations
}
```

Registration example:

```tsx
const components: TamboComponent[] = [
  {
    name: "MetricCard",
    description: "Displays a single metric with label, value, and optional trend",
    component: MetricCard,
    propsSchema: z.object({
      label: z.string().describe("The metric label"),
      value: z.number().describe("The metric value"),
      trend: z.enum(["up", "down", "flat"]).optional().describe("Trend direction"),
    }),
  },
];
```

The Zod schema serves dual purpose: runtime prop validation AND LLM tool definition. The `.describe()` calls on each field become the tool parameter descriptions the LLM sees.

### 2.4 useTambo() Hook

The primary hook providing thread state, streaming status, and thread management:

```tsx
const {
  // Thread State
  thread,                    // ThreadState | undefined
  messages,                  // TamboThreadMessage[]
  currentThreadId,           // string

  // Streaming Status
  streamingState,            // StreamingState { status, runId, messageId, error }
  isStreaming,               // boolean (status === "streaming")
  isWaiting,                 // boolean (status === "waiting")
  isIdle,                    // boolean (status === "idle")

  // Thread Management
  initThread,                // (threadId, initialThread?) => void
  switchThread,              // (threadId) => void
  startNewThread,            // () => string
  updateThreadName,          // (threadId, name) => Promise<void>

  // Run Control
  cancelRun,                 // () => Promise<void>

  // Registry
  registerComponent,         // (component) => void
  componentList,             // ComponentRegistry
  toolRegistry,              // Map<string, TamboTool>

  // API Access
  client,                    // Tambo API client
} = useTambo();
```

**StreamingState type**:
```typescript
interface StreamingState {
  status: RunStatus;  // "idle" | "waiting" | "streaming"
  runId?: string;
  messageId?: string;
  startTime?: number;
  error?: { message: string; code?: string };
}
```

**TamboThreadMessage type**:
```typescript
interface TamboThreadMessage {
  id: string;
  role: MessageRole;
  content: Content[];     // Array of content blocks
  createdAt?: string;
  metadata?: Record<string, unknown>;
  parentMessageId?: string;
  reasoning?: string[];
  reasoningDurationMS?: number;
}
```

**Content block types**:
```typescript
type Content =
  | TextContent
  | TamboComponentContent    // Has streamingState: "started" | "streaming" | "done"
  | TamboToolUseContent
  | ToolResultContent
  | ResourceContent;
```

### 2.5 useTamboThreadInput() Hook

Manages chat input state and message submission:

```tsx
const {
  value,           // string - Current input text
  setValue,         // Dispatch<SetStateAction<string>>
  submit,          // (options?) => Promise<{ threadId? }>
  images,          // StagedImage[] - Staged images for multimodal
  addImage,        // (file: File) => Promise<void>
  removeImage,     // (id: string) => void
  clearImages,     // () => void
  threadId,        // string | undefined
  isPending,       // boolean - Submission in progress
  isDisabled,      // boolean - Pending or unauthenticated
  isError,         // boolean - Submission failed
  error,           // Error | null
} = useTamboThreadInput();
```

Usage in a chat input:

```tsx
function ChatInput() {
  const { value, setValue, submit, isPending } = useTamboThreadInput();

  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        disabled={isPending}
      />
      <button type="submit" disabled={isPending || !value.trim()}>
        Send
      </button>
    </form>
  );
}
```

Input state is shared via `TamboThreadInputProvider` (inside TamboProvider), so multiple components can read/write the same input value.

### 2.6 useTamboComponentState() Hook -- Bidirectional State Sync

```typescript
function useTamboComponentState<S>(
  keyName: string,         // Unique key identifying this state
  initialValue: S,         // Initial state value
  debounceTime?: number,   // Milliseconds to debounce server updates (default: 500)
): [
  S,                                              // Current state value
  (S | ((prev: S) => S)) => void,                 // State setter (supports functional updates)
  { isPending: boolean; error: Error | null; flush: () => void }
]
```

**How bidirectional sync works**:

1. **Component -> Server**: When the user changes state (e.g., edits a text field), `setState` updates the local value immediately and debounces a sync to the Tambo server. The server stores this as part of the component's current state in the thread.

2. **Server -> Component**: When the AI streams new prop values (e.g., user asks "change the title to X"), the server pushes updated state to the component through the rendering pipeline.

3. **Constraint**: This hook only works within components rendered via `ComponentRenderer` or components that are part of the message rendering pipeline. It will not work in arbitrary components outside the Tambo context.

**Critical question answered: Does state sync re-invoke the LLM?**

Based on the documentation: `useTamboComponentState` syncs state to the server with debouncing. The state becomes visible to the AI as context (via "automatic context sending" from `withTamboInteractable`). However, state changes alone do NOT automatically re-invoke the LLM. The LLM is only invoked when:
- The user sends a new message via `submit()`
- The user's message references the component (e.g., "update the title of that note")

The bidirectional sync makes state *available* to the AI for the next invocation, but it does not trigger a new generation. This is client-side state management with server persistence, not an LLM feedback loop.

Example:

```tsx
function EditableCard({ title: initialTitle }: { title: string }) {
  const [title, setTitle, { isPending }] = useTamboComponentState(
    "title",
    initialTitle,
    300, // debounce 300ms
  );

  return (
    <div>
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className={isPending ? "saving" : ""}
      />
      {isPending && <span>Saving...</span>}
    </div>
  );
}
```

### 2.7 withTamboInteractable() HOC

For interactable (pre-placed) components with bidirectional AI sync:

```tsx
import { withTamboInteractable } from "@tambo-ai/react";

export const InteractableNote = withTamboInteractable(Note, {
  componentName: "Note",
  description: "A note component supporting title, content, and color changes",
  propsSchema: NotePropsSchema,
});
```

This HOC automatically:
- Sends current props to Tambo as context (AI can see the component's state)
- Registers update tools so the AI can modify the component's props via natural language

### 2.8 Streaming and Partial Props

**The rendering pipeline**:

1. LLM streams tokens via Vercel AI SDK
2. `ComponentStreamTracker` incrementally parses partial JSON for component props
3. `streamReducer` accumulates streamed events immutably in thread state
4. React re-renders as each event arrives
5. `ComponentRenderer` looks up the component by name in the registry, parses props (handling partial JSON), validates against schema, and renders

**Content block streaming states**: Each `TamboComponentContent` block has a `streamingState` property with values `"started"`, `"streaming"`, or `"done"`.

**With Ollama (simulated streaming)**: Ollama buffers the complete tool call and emits it as one chunk. So in practice, components transition from `started` -> `done` with no meaningful `streaming` phase. The `loadingComponent` on `TamboComponent` is what users see during the `started` phase.

### 2.9 ComponentRenderer

Used to render AI-generated components from message content blocks:

```tsx
{messages.map((msg) =>
  msg.content.map((block) => {
    if (block.type === "component") {
      return (
        <ComponentRenderer
          key={block.id}
          content={block}
          threadId={currentThreadId}
          messageId={msg.id}
        />
      );
    }
    if (block.type === "text") {
      return <p key={block.id}>{block.text}</p>;
    }
    return null;
  })
)}
```

`ComponentRenderer` internally wraps rendered components with `ComponentContentProvider`, enabling hooks like `useTamboComponentState` and `useTamboStreamStatus` to work inside rendered components.

### 2.10 Additional Hooks

- **`useTamboSuggestions()`**: Generates contextual prompt suggestions. Returns `{ suggestions, accept, generate }`.
- **`useTamboThreadList()`**: Lists threads. Returns `{ data: { threads, hasMore, nextCursor } }`.
- **`useTamboStreamStatus()`**: Stream status within a rendered component. Returns `{ isSuccess, isError }`.

---

## 3. Next.js 15 + Tambo

### 3.1 "use client" Requirements

**Yes, Tambo requires `"use client"` directives.** The documentation explicitly states: "All custom components must include `'use client'` directive." This is because:

- `TamboProvider` uses React context (client-side only)
- All Tambo hooks (`useTambo`, `useTamboThreadInput`, `useTamboComponentState`) are client-side hooks
- Component interactivity (state, event handlers) requires client rendering

The pattern is:
- Layout files can be Server Components
- The page containing `TamboProvider` must be `"use client"` (or wrap it in a client component)
- All registered components must be `"use client"`

### 3.2 App Router vs Pages Router

Tambo is documented and templated for App Router. The quickstart generates an App Router project. There is no mention of Pages Router support in any documentation. Use App Router.

### 3.3 Recommended Project Structure

From the Tambo quickstart template:

```
src/
  app/
    layout.tsx              # Root layout (can be server component)
    page.tsx                # Landing/redirect
    chat/
      page.tsx              # "use client" - TamboProvider + chat UI
  components/
    metric-card.tsx         # "use client" - registered component
    data-table.tsx          # "use client" - registered component
    chart.tsx               # "use client" - registered component
    todo-list.tsx           # "use client" - interactable component
  lib/
    tambo.ts                # Component and tool registration arrays
```

The `tambo.ts` file is the central registration hub where `TamboComponent[]` and `TamboTool[]` arrays are defined and exported, then passed to `TamboProvider` in the chat page.

### 3.4 Environment Variables

For Next.js with self-hosted Tambo:

```bash
# .env.local
NEXT_PUBLIC_TAMBO_API_KEY=<key from Tambo dashboard>
NEXT_PUBLIC_TAMBO_URL=http://localhost:8261
```

The `NEXT_PUBLIC_` prefix is required because these values are used in client-side code.

---

## 4. Ollama OpenAI-Compatible Endpoint

### 4.1 Endpoint Details

- **Base URL**: `http://localhost:11434/v1/`
- **Chat completions**: `POST /v1/chat/completions`
- **API key**: Any non-empty string works (e.g., `ollama`)
- **Models endpoint**: `GET /v1/models`

### 4.2 Tool Calling Format

Ollama uses the standard OpenAI tool calling format:

**Request** -- tools array:
```json
{
  "model": "llama3.3:70b",
  "messages": [{"role": "user", "content": "..."}],
  "tools": [
    {
      "type": "function",
      "function": {
        "name": "render_metric_card",
        "description": "Displays a metric",
        "parameters": {
          "type": "object",
          "required": ["label", "value"],
          "properties": {
            "label": {"type": "string", "description": "The metric label"},
            "value": {"type": "number", "description": "The metric value"}
          }
        }
      }
    }
  ]
}
```

**Response** -- tool_calls in assistant message:
```json
{
  "message": {
    "role": "assistant",
    "tool_calls": [
      {
        "type": "function",
        "function": {
          "name": "render_metric_card",
          "arguments": {"label": "Revenue", "value": 42000}
        }
      }
    ]
  }
}
```

### 4.3 Tool Calling Support by Model

Models that support tools have a "tools" tag on the Ollama model page. Confirmed tool-calling models:
- `llama3.3:70b` -- most reliable for tool calling
- `llama3.1:8b` / `llama3.1:70b`
- `qwen3:30b` -- MoE architecture, only 3B active params, fast
- `mistral` variants

**Important limitation**: `tool_choice` parameter is NOT supported. You cannot force the model to use a specific tool. The model decides whether to call tools based on the prompt.

### 4.4 Streaming with Tool Calls

**Critical finding**: Ollama does NOT progressively stream tool call arguments the way OpenAI does. Even with `"stream": true`, Ollama buffers the complete tool call and emits it as one chunk. The Vercel AI SDK's Ollama provider uses **simulated streaming** -- generating the full response first, then chunking it to the client.

This means for Tambo components:
- Props arrive all at once, not incrementally
- Components transition: loading state -> fully rendered (no progressive fill-in)
- The `loadingComponent` on `TamboComponent` handles the waiting period

### 4.5 Supported Parameters

| Parameter           | Supported | Notes                                    |
|--------------------|-----------|------------------------------------------|
| `model`            | Yes       | Required                                 |
| `messages`         | Yes       | Required                                 |
| `tools`            | Yes       | OpenAI format                            |
| `tool_choice`      | No        | Cannot force tool selection              |
| `temperature`      | Yes       | 0-2 range                                |
| `top_p`            | Yes       | Nucleus sampling                         |
| `max_tokens`       | Yes       | Max response length                      |
| `stop`             | Yes       | Stop sequences                           |
| `stream`           | Yes       | But tool calls are buffered              |
| `seed`             | Yes       | For reproducible outputs                 |
| `response_format`  | Yes       | JSON mode                                |
| `reasoning_effort` | Yes       | "high"/"medium"/"low"/"none"             |
| `logprobs`         | No        | Not supported                            |
| `logit_bias`       | No        | Not supported                            |
| `n`                | No        | Not supported                            |

### 4.6 OLLAMA_HOST on macOS

**Default binding**: `127.0.0.1:11434` (localhost only -- Docker containers CANNOT reach this).

**To expose to Docker containers**, you must set `OLLAMA_HOST=0.0.0.0` before starting Ollama.

**macOS-specific issue**: Environment variables set in shell config files (`~/.zshrc`, `~/.bashrc`) do NOT affect Ollama's launchd service. There are two approaches:

**Option A -- launchctl (affects the Ollama.app GUI service)**:
```bash
launchctl setenv OLLAMA_HOST "0.0.0.0:11434"
# Then restart the Ollama application
```

**Option B -- run ollama serve directly in a terminal (simpler for dev)**:
```bash
OLLAMA_HOST=0.0.0.0 ollama serve
```

Option B is simpler for local development: quit the Ollama desktop app, then run `ollama serve` from a terminal with the env var set. This avoids launchctl complexity.

**From Docker containers**, Ollama is reachable at `http://host.docker.internal:11434`. This is standard Docker Desktop networking on macOS. In the Tambo dashboard, the OpenAI-compatible base URL should be `http://host.docker.internal:11434/v1`.

### 4.7 Cross-Origin

Ollama permits cross-origin requests from `127.0.0.1` and `0.0.0.0` by default. For browser access from a different origin (e.g., `localhost:3000`), set:

```bash
OLLAMA_ORIGINS="http://localhost:*" ollama serve
```

However, for this project the Next.js app does not call Ollama directly -- the Tambo API service acts as the intermediary. So CORS on Ollama is not a concern for the Next.js frontend.

---

## 5. Answers to Outstanding Questions from Requirements Doc

### Q1: Can FALLBACK_OPENAI_API_KEY be a dummy value?

**Yes.** The docker-compose.yml uses `${FALLBACK_OPENAI_API_KEY:-}` (empty-string default), so the service starts with any value. Since Ollama will be configured as the per-project provider through the dashboard, the fallback key is never used for LLM calls. Set it to a descriptive dummy value like `not-needed-using-ollama`.

### Q2: Which chart library for simulated streaming?

Since Ollama delivers all props at once (no progressive fill-in), any chart library works equally well. Recharts is the most commonly used in Tambo examples (the README uses it in the `Graph` component example). It is a good default choice.

### Q3: Does useTamboComponentState re-invoke the LLM?

**No.** State changes sync to the server (with debouncing) and become available as context for future LLM calls, but they do NOT automatically trigger a new generation. The LLM is only invoked when the user sends a new message via `submit()`. This is client-side state management with server-side persistence, not an LLM feedback loop. This means bidirectional sync works fine with Ollama -- user edits are persisted and visible to the AI on the next user message, with no intermediate LLM calls.

---

## 6. SDK Version Notes (React SDK 1.0 Migration)

The current SDK (1.0+) has these notable changes from pre-1.0:
- `contextKey` renamed to `userKey`
- Streaming is always enabled (no `streaming` prop)
- Messages use rich content blocks (text, component, tool_use, tool_result, resource)
- `sendThreadMessage()` removed -- use `useTamboThreadInput().submit()` instead
- `generationStage` replaced with `streamingState.status`
- `withInteractable` renamed to `withTamboInteractable`
- Tool schemas split into separate `inputSchema` and `outputSchema` (was single `toolSchema`)
- Zod 3.25.76, Zod 4.x, and JSON Schema all supported for schemas

---

## Sources

- [Tambo Self-Hosting Overview](https://docs.tambo.co/guides/self-hosting)
- [Tambo Self-Hosting Quickstart](https://docs.tambo.co/guides/self-hosting/quickstart)
- [Tambo Self-Hosting Environment Variables](https://docs.tambo.co/guides/self-hosting/environment-variables)
- [Tambo SELF-HOSTING.md (GitHub)](https://github.com/tambo-ai/tambo/blob/main/SELF-HOSTING.md)
- [Tambo docker-compose.yml (GitHub)](https://github.com/tambo-ai/tambo/blob/main/docker-compose.yml)
- [Tambo docker.env.example (GitHub)](https://github.com/tambo-ai/tambo/blob/main/docker.env.example)
- [Tambo React SDK Reference](https://docs.tambo.co/reference/react-sdk)
- [Tambo React SDK Hooks](https://docs.tambo.co/reference/react-sdk/hooks)
- [Tambo React SDK Providers](https://docs.tambo.co/reference/react-sdk/providers)
- [Tambo React SDK Types](https://docs.tambo.co/reference/react-sdk/types)
- [Tambo React SDK Migration](https://docs.tambo.co/reference/react-sdk/migration)
- [Tambo Interactable Components](https://docs.tambo.co/concepts/generative-interfaces/interactable-components)
- [Tambo Custom LLM Parameters](https://docs.tambo.co/models/custom-llm-parameters)
- [Tambo OpenAI Provider](https://docs.tambo.co/reference/llm-providers/openai)
- [Tambo Quickstart](https://docs.tambo.co/getting-started/quickstart)
- [Tambo README (GitHub)](https://github.com/tambo-ai/tambo/blob/main/README.md)
- [Tambo DeepWiki](https://deepwiki.com/tambo-ai/tambo)
- [Ollama OpenAI Compatibility](https://docs.ollama.com/api/openai)
- [Ollama Tool Calling](https://docs.ollama.com/capabilities/tool-calling)
- [Ollama FAQ (OLLAMA_HOST)](https://docs.ollama.com/faq)
- [Ollama Tool Support Blog](https://ollama.com/blog/tool-support)
- [GitHub Issue: Ollama macOS binding](https://github.com/ollama/ollama/issues/3581)
