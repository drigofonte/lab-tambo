import { TamboComponent } from "@tambo-ai/react";
import { StatsCard, StatsCardPropsSchema } from "@/components/generative/stats-card";
import { DataTable, DataTablePropsSchema } from "@/components/generative/data-table";
import { Chart, ChartPropsSchema } from "@/components/generative/chart";
import { TodoList, TodoListPropsSchema } from "@/components/interactable/todo-list";

export const tamboComponents: TamboComponent[] = [
  {
    name: "StatsCard",
    description:
      "Displays a single metric or KPI with optional trend indicator. Use when the user asks about a metric, statistic, KPI, or single data point.",
    component: StatsCard,
    propsSchema: StatsCardPropsSchema,
  },
  {
    name: "DataTable",
    description:
      "Displays tabular data with sortable columns. Use when the user asks to see data in a table, list, comparison, or spreadsheet format.",
    component: DataTable,
    propsSchema: DataTablePropsSchema,
  },
  {
    name: "Chart",
    description:
      "Renders bar, line, or pie charts for data visualization. Use when the user asks for a chart, graph, plot, or visual representation of data.",
    component: Chart,
    propsSchema: ChartPropsSchema,
  },
  {
    name: "TodoList",
    description:
      "An interactive todo list that users can edit directly. Use when the user asks to create, manage, or track a list of tasks, todos, or items.",
    component: TodoList,
    propsSchema: TodoListPropsSchema,
  },
];
