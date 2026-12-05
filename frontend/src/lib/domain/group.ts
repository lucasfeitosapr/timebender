import type { Task } from "../api/types";

/** Tasks grouped by project key (null = no project). Order within a group is kept. */
export function groupByProject(tasks: readonly Task[]): Map<string | null, Task[]> {
  const groups = new Map<string | null, Task[]>();
  for (const task of tasks) {
    const list = groups.get(task.project);
    if (list) list.push(task);
    else groups.set(task.project, [task]);
  }
  return groups;
}
