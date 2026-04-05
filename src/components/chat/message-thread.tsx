"use client";

import { useTambo, ComponentRenderer, type Content } from "@tambo-ai/react";
import { useEffect, useRef } from "react";

function ContentBlock({
  content,
  threadId,
  messageId,
}: {
  content: Content;
  threadId: string;
  messageId: string;
}) {
  if (content.type === "text") {
    return (
      <p className="whitespace-pre-wrap text-zinc-800 dark:text-zinc-200">
        {content.text}
      </p>
    );
  }

  if (content.type === "component") {
    return (
      <ComponentRenderer
        key={content.id}
        content={content}
        threadId={threadId}
        messageId={messageId}
        fallback={
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
            Unknown component: {content.name}
          </div>
        }
      />
    );
  }

  return null;
}

export function MessageThread() {
  const { messages, isStreaming, isWaiting, currentThreadId } = useTambo();
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
      {messages.length === 0 && !isStreaming && !isWaiting && (
        <div className="flex flex-1 items-center justify-center h-full">
          <div className="text-center space-y-2">
            <p className="text-zinc-400 text-lg">
              Send a message to get started
            </p>
            <p className="text-zinc-400 text-sm">
              Try: &quot;Show me a stat card for revenue of $1.2M&quot;
            </p>
          </div>
        </div>
      )}

      {messages.map((message) => {
        const isUser = message.role === "user";
        return (
          <div
            key={message.id}
            className={`flex ${isUser ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[80%] rounded-2xl px-4 py-3 space-y-2 ${
                isUser
                  ? "bg-blue-600 text-white"
                  : "bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800"
              }`}
            >
              {message.content.map((block, i) => (
                <ContentBlock
                  key={block.type === "component" ? block.id : i}
                  content={block}
                  threadId={currentThreadId}
                  messageId={message.id}
                />
              ))}
            </div>
          </div>
        );
      })}

      {(isStreaming || isWaiting) && (
        <div className="flex justify-start">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl px-4 py-3">
            <div className="flex items-center gap-2 text-zinc-500">
              <div className="flex gap-1">
                <span className="w-2 h-2 bg-zinc-400 rounded-full animate-bounce [animation-delay:-0.3s]" />
                <span className="w-2 h-2 bg-zinc-400 rounded-full animate-bounce [animation-delay:-0.15s]" />
                <span className="w-2 h-2 bg-zinc-400 rounded-full animate-bounce" />
              </div>
              <span className="text-sm">Thinking...</span>
            </div>
          </div>
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
}
