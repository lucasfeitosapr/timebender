// Start anywhere and attach (milestone 2, step 04): which task a ▶ belongs to, and the
// "Attach…" picker on a running timer. Pure and framework-free (attach.test.ts).
import type { AttachBody, Entry, Task } from "../api/types";

export interface AttachGroup {
  /** Project key; null = tasks with no project. */
  key: string | null;
  title: string;
  tasks: { id: string; title: string }[];
}

/**
 * Picker groups in sidebar order: each project (even one with no open task, so time can go
 * to the project alone) with its open tasks, then tasks with no project. `keep`: the task
 * already attached stays listed even when it is done.
 */
export function attachGroups(
  order: readonly string[],
  tasks: readonly Task[],
  titles: ReadonlyMap<string, string>,
  keep: string | null = null,
): AttachGroup[] {
  const pick = (t: Task): boolean => t.status !== "done" || t.id === keep;
  const short = (t: Task): { id: string; title: string } => ({ id: t.id, title: t.title });
  const groups: AttachGroup[] = order.map((key) => ({
    key,
    title: titles.get(key) ?? key,
    tasks: tasks.filter((t) => t.project === key && pick(t)).map(short),
  }));
  const loose = tasks.filter((t) => t.project === null && pick(t)).map(short);
  if (loose.length > 0) groups.push({ key: null, title: "No project", tasks: loose });
  return groups;
}

/** The picker value for what an entry carries now. */
export function choiceOf(entry: Entry): string {
  if (entry.task_id) return `task:${entry.task_id}`;
  if (entry.project) return `project:${entry.project}`;
  return "none";
}

/** A picker value → the attach body (the server takes the project from a task). */
export function bodyOf(choice: string): AttachBody {
  if (choice.startsWith("task:")) return { task_id: choice.slice(5) };
  if (choice.startsWith("project:")) return { project: choice.slice(8) };
  return {};
}

function newest(running: readonly Entry[], match: (e: Entry) => boolean): Entry | null {
  let found: Entry | null = null;
  for (const e of running) {
    if (e.kind !== "task" || !match(e)) continue;
    if (!found || Date.parse(e.start) > Date.parse(found.start)) found = e;
  }
  return found;
}

/** The newest running timer on a task: the one ■ on that task's card stops. */
export function runningFor(taskId: string, running: readonly Entry[]): Entry | null {
  return newest(running, (e) => e.task_id === taskId);
}

/**
 * Tasks with a timer running (T18 b, Lucas 6 dec): their card and bar get the running look,
 * in whatever column the note's status says. Display only: nothing is written.
 */
export function runningTaskIds(running: readonly Entry[]): Set<string> {
  return new Set(running.flatMap((e) => (e.task_id && e.stop === null ? [e.task_id] : [])));
}

/**
 * The newest running timer on a project alone (no task): the one ■ on the project's
 * sidebar row stops. A timer on one of its tasks belongs to that task's own button.
 */
export function runningOnProject(project: string, running: readonly Entry[]): Entry | null {
  return newest(running, (e) => e.project === project && e.task_id === null);
}
