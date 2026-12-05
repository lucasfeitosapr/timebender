// Board (step 07): one column per normalized status, cards grouped by project in sidebar
// order. About status, not time: dated and undated tasks alike. "blocked" reads as
// "On hold" (Lucas, 6 dec); the notes keep their own words. Pure (board.test.ts).
// Diagram: docs/logic/board.md
import type { Status, Task } from "../api/types";

const LABELS: Record<Status, string> = {
  todo: "To do",
  "in-progress": "In progress",
  blocked: "On hold",
  done: "Done",
  other: "Other",
};

/** Always shown, in this order; "other" only when some task needs it. */
const KNOWN: readonly Status[] = ["todo", "in-progress", "blocked", "done"];

export function statusLabel(s: Status): string {
  return LABELS[s];
}

export interface BoardGroup {
  /** Project key; null = no project. */
  key: string | null;
  tasks: Task[];
}

export interface BoardColumn {
  status: Status;
  label: string;
  count: number;
  groups: BoardGroup[];
}

/** Key for a project group inside one column (saved when collapsed). */
export function boardGroupKey(status: Status, project: string | null): string {
  return `${status}/${project ?? ""}`;
}

export function boardColumns(order: readonly string[], tasks: readonly Task[]): BoardColumn[] {
  const statuses = tasks.some((t) => t.status === "other") ? [...KNOWN, "other" as const] : KNOWN;
  // projects missing from the order still show, after the ordered ones; no project last
  const known = new Set(order);
  const strays = [
    ...new Set(tasks.map((t) => t.project).filter((p): p is string => p !== null && !known.has(p))),
  ];
  const keys: (string | null)[] = [...order, ...strays, null];

  return statuses.map((status) => {
    const inColumn = tasks.filter((t) => t.status === status);
    const groups = keys
      .map((key) => ({ key, tasks: inColumn.filter((t) => t.project === key) }))
      .filter((g) => g.tasks.length > 0);
    return { status, label: LABELS[status], count: inColumn.length, groups };
  });
}
