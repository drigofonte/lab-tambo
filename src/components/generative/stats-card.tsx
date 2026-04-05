"use client";

import { z } from "zod";

export const StatsCardPropsSchema = z.object({
  title: z
    .string()
    .describe(
      "Title of the metric, e.g. 'Monthly Revenue', 'Active Users'"
    ),
  value: z
    .string()
    .describe(
      "The main value to display, e.g. '$1.2M', '45,231', '99.9%'"
    ),
  change: z
    .number()
    .optional()
    .describe(
      "Percentage change from previous period, e.g. 12.5 for +12.5%, -3.2 for -3.2%"
    ),
  trend: z
    .enum(["up", "down", "neutral"])
    .optional()
    .describe(
      "Direction of the trend. Use 'up' for positive change, 'down' for negative, 'neutral' for flat"
    ),
  description: z
    .string()
    .optional()
    .describe(
      "Additional context about the metric, e.g. 'Compared to last month'"
    ),
});

type StatsCardProps = z.infer<typeof StatsCardPropsSchema>;

function TrendIndicator({ trend }: { trend?: "up" | "down" | "neutral" }) {
  if (trend === "up") {
    return (
      <span className="inline-flex items-center text-green-600">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 20 20"
          fill="currentColor"
          className="h-4 w-4"
        >
          <path
            fillRule="evenodd"
            d="M10 17a.75.75 0 01-.75-.75V5.612L5.29 9.77a.75.75 0 01-1.08-1.04l5.25-5.5a.75.75 0 011.08 0l5.25 5.5a.75.75 0 11-1.08 1.04l-3.96-4.158V16.25A.75.75 0 0110 17z"
            clipRule="evenodd"
          />
        </svg>
      </span>
    );
  }

  if (trend === "down") {
    return (
      <span className="inline-flex items-center text-red-600">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 20 20"
          fill="currentColor"
          className="h-4 w-4"
        >
          <path
            fillRule="evenodd"
            d="M10 3a.75.75 0 01.75.75v10.638l3.96-4.158a.75.75 0 111.08 1.04l-5.25 5.5a.75.75 0 01-1.08 0l-5.25-5.5a.75.75 0 111.08-1.04l3.96 4.158V3.75A.75.75 0 0110 3z"
            clipRule="evenodd"
          />
        </svg>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center text-gray-400">
      <span className="text-sm font-medium">&mdash;</span>
    </span>
  );
}

export function StatsCard({
  title,
  value,
  change,
  trend,
  description,
}: Partial<StatsCardProps>) {
  if (!title && !value) {
    return (
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="animate-pulse space-y-3">
          <div className="h-4 w-24 rounded bg-gray-200" />
          <div className="h-8 w-32 rounded bg-gray-200" />
          <div className="h-3 w-40 rounded bg-gray-200" />
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
      <p className="text-sm font-medium text-gray-500">{title ?? "--"}</p>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="text-3xl font-semibold tracking-tight text-gray-900">
          {value ?? "--"}
        </span>
        {trend && <TrendIndicator trend={trend} />}
        {change != null && (
          <span
            className={`text-sm font-medium ${
              trend === "up"
                ? "text-green-600"
                : trend === "down"
                  ? "text-red-600"
                  : "text-gray-500"
            }`}
          >
            {change > 0 ? "+" : ""}
            {change}%
          </span>
        )}
      </div>
      {description && (
        <p className="mt-1 text-sm text-gray-400">{description}</p>
      )}
    </div>
  );
}
