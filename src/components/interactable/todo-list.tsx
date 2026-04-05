"use client";

import { useState } from "react";
import { z } from "zod";
import {
  withTamboInteractable,
  useTamboComponentState,
} from "@tambo-ai/react";

export const TodoListPropsSchema = z.object({
  title: z
    .string()
    .optional()
    .describe(
      "Title for the todo list, e.g. 'Weekend Tasks', 'Shopping List'"
    ),
  items: z
    .array(
      z.object({
        text: z.string().describe("The todo item text"),
        completed: z.boolean().describe("Whether the item is completed"),
      })
    )
    .describe("List of todo items to display"),
});

type TodoListProps = z.infer<typeof TodoListPropsSchema>;

type TodoItem = { text: string; completed: boolean };

function TodoListInner(props: TodoListProps) {
  const [items, setItems] = useTamboComponentState<TodoItem[]>(
    "todoItems",
    props.items ?? []
  );
  const [newItemText, setNewItemText] = useState("");

  const isSkeleton = !props.title && (!props.items || props.items.length === 0);

  if (isSkeleton && (!items || items.length === 0)) {
    return (
      <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-700 dark:bg-zinc-900">
        <div className="mb-4 h-6 w-40 animate-pulse rounded bg-zinc-200 dark:bg-zinc-700" />
        <ul className="space-y-3">
          {[0, 1, 2].map((i) => (
            <li key={i} className="flex items-center gap-3">
              <div className="h-5 w-5 animate-pulse rounded border border-zinc-300 bg-zinc-100 dark:border-zinc-600 dark:bg-zinc-800" />
              <div
                className="h-4 animate-pulse rounded bg-zinc-200 dark:bg-zinc-700"
                style={{ width: `${60 + i * 15}%` }}
              />
            </li>
          ))}
        </ul>
      </div>
    );
  }

  function toggleItem(index: number) {
    setItems((prev) =>
      (prev ?? []).map((item, i) =>
        i === index ? { ...item, completed: !item.completed } : item
      )
    );
  }

  function removeItem(index: number) {
    setItems((prev) => (prev ?? []).filter((_, i) => i !== index));
  }

  function addItem() {
    const trimmed = newItemText.trim();
    if (!trimmed) return;
    setItems((prev) => [...(prev ?? []), { text: trimmed, completed: false }]);
    setNewItemText("");
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      addItem();
    }
  }

  return (
    <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-700 dark:bg-zinc-900">
      {props.title && (
        <h3 className="mb-4 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
          {props.title}
        </h3>
      )}

      {(!items || items.length === 0) ? (
        <p className="mb-4 text-sm text-zinc-500 dark:text-zinc-400">
          No items yet. Add your first task!
        </p>
      ) : (
        <ul className="mb-4 space-y-2">
          {(items ?? []).map((item, index) => (
            <li
              key={index}
              className="group flex items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800"
            >
              <button
                type="button"
                onClick={() => toggleItem(index)}
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                  item.completed
                    ? "border-emerald-500 bg-emerald-500 text-white"
                    : "border-zinc-300 bg-white dark:border-zinc-600 dark:bg-zinc-800"
                }`}
                aria-label={
                  item.completed
                    ? `Mark "${item.text}" as incomplete`
                    : `Mark "${item.text}" as complete`
                }
              >
                {item.completed && (
                  <svg
                    className="h-3 w-3"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={3}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                )}
              </button>

              <span
                className={`flex-1 text-sm transition-colors ${
                  item.completed
                    ? "text-zinc-400 line-through dark:text-zinc-500"
                    : "text-zinc-800 dark:text-zinc-200"
                }`}
              >
                {item.text}
              </span>

              <button
                type="button"
                onClick={() => removeItem(index)}
                className="ml-auto hidden h-5 w-5 shrink-0 items-center justify-center rounded text-zinc-400 transition-colors hover:bg-zinc-200 hover:text-zinc-600 group-hover:flex dark:hover:bg-zinc-700 dark:hover:text-zinc-300"
                aria-label={`Remove "${item.text}"`}
              >
                <svg
                  className="h-3 w-3"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-center gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
        <input
          type="text"
          value={newItemText}
          onChange={(e) => setNewItemText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Add item..."
          className="flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-sm text-zinc-800 placeholder-zinc-400 outline-none transition-colors focus:border-zinc-400 focus:ring-1 focus:ring-zinc-400 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:placeholder-zinc-500 dark:focus:border-zinc-500 dark:focus:ring-zinc-500"
        />
      </div>
    </div>
  );
}

export const TodoList = withTamboInteractable(TodoListInner, {
  componentName: "TodoList",
  description:
    "An interactive todo list that lets users add, complete, and remove tasks. State changes sync to the Tambo thread without LLM round-trips.",
  propsSchema: TodoListPropsSchema,
});
