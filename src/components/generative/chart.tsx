"use client";

import { z } from "zod";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

const datasetSchema = z.object({
  label: z
    .string()
    .describe("Dataset name shown in legend, e.g. 'Revenue', 'Costs'"),
  data: z
    .array(z.number())
    .describe("Numeric values, must have same length as labels"),
  color: z
    .string()
    .optional()
    .describe(
      "CSS color for this dataset, e.g. '#3b82f6', 'rgb(59,130,246)'"
    ),
});

export const ChartPropsSchema = z.object({
  type: z
    .enum(["bar", "line", "pie"])
    .describe(
      "Use 'bar' for comparisons, 'line' for trends over time, 'pie' for proportions/percentages"
    ),
  title: z
    .string()
    .optional()
    .describe(
      "Title for the chart, e.g. 'Quarterly Revenue', 'User Growth'"
    ),
  labels: z
    .array(z.string())
    .describe(
      "Labels for x-axis categories or pie segments, e.g. ['Q1', 'Q2', 'Q3', 'Q4']"
    ),
  datasets: z
    .array(datasetSchema)
    .describe(
      "Array of datasets to plot, each with a label, data array, and optional color"
    ),
});

type ChartProps = Partial<z.infer<typeof ChartPropsSchema>>;

const DEFAULT_COLORS = [
  "#3b82f6",
  "#ef4444",
  "#10b981",
  "#f59e0b",
  "#8b5cf6",
];

function getColor(index: number, explicitColor?: string): string {
  return explicitColor ?? DEFAULT_COLORS[index % DEFAULT_COLORS.length];
}

export function Chart({ type, title, labels, datasets }: ChartProps) {
  if (!type || !labels || !datasets) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex h-[300px] animate-pulse items-center justify-center rounded-lg bg-zinc-100 dark:bg-zinc-800">
          <span className="text-sm text-zinc-400">Generating chart...</span>
        </div>
      </div>
    );
  }

  // Transform labels + datasets into Recharts data format
  // e.g. [{ name: "Q1", Revenue: 100, Costs: 80 }, ...]
  const chartData = labels.map((label, i) => {
    const point: Record<string, string | number> = { name: label };
    datasets.forEach((ds) => {
      point[ds.label] = ds.data[i] ?? 0;
    });
    return point;
  });

  // For pie charts, use the first dataset only
  const pieData = labels.map((label, i) => ({
    name: label,
    value: datasets[0]?.data[i] ?? 0,
  }));

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      {title && (
        <h3 className="mb-3 text-sm font-semibold text-zinc-700 dark:text-zinc-300">
          {title}
        </h3>
      )}

      <ResponsiveContainer width="100%" height={300}>
        {type === "bar" ? (
          <BarChart data={chartData}>
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip />
            <Legend />
            {datasets.map((ds, i) => (
              <Bar
                key={ds.label}
                dataKey={ds.label}
                fill={getColor(i, ds.color)}
              />
            ))}
          </BarChart>
        ) : type === "line" ? (
          <LineChart data={chartData}>
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip />
            <Legend />
            {datasets.map((ds, i) => (
              <Line
                key={ds.label}
                type="monotone"
                dataKey={ds.label}
                stroke={getColor(i, ds.color)}
                strokeWidth={2}
              />
            ))}
          </LineChart>
        ) : (
          <PieChart>
            <Pie
              data={pieData}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              outerRadius={100}
              label
            >
              {pieData.map((_, i) => (
                <Cell
                  key={i}
                  fill={getColor(i, datasets[0]?.color)}
                />
              ))}
            </Pie>
            <Tooltip />
            <Legend />
          </PieChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
