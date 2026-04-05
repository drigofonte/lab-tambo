"use client";

import { TamboProvider } from "@tambo-ai/react";
import { tamboComponents } from "@/lib/tambo";
import { MessageThread } from "@/components/chat/message-thread";
import { ChatInput } from "@/components/chat/chat-input";
import { ChatErrorBoundary } from "@/components/chat/error-boundary";

function getApiKey(): string {
  const key = process.env.NEXT_PUBLIC_TAMBO_API_KEY;
  if (!key) {
    throw new Error(
      "Missing NEXT_PUBLIC_TAMBO_API_KEY. Follow the setup guide in README.md to configure your Tambo API key."
    );
  }
  return key;
}

export default function ChatPage() {
  return (
    <ChatErrorBoundary>
      <TamboProvider
        apiKey={getApiKey()}
        tamboUrl={process.env.NEXT_PUBLIC_TAMBO_API_URL}
        userKey="local-showcase-user"
        components={tamboComponents}
      >
        <div className="flex flex-col h-screen bg-zinc-50 dark:bg-zinc-950">
          <header className="border-b border-zinc-200 dark:border-zinc-800 px-6 py-3">
            <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Tambo Generative UI Showcase
            </h1>
            <p className="text-sm text-zinc-500">
              Powered by local Ollama &middot; llama3.3:70b
            </p>
          </header>
          <MessageThread />
          <ChatInput />
        </div>
      </TamboProvider>
    </ChatErrorBoundary>
  );
}
