// Lightweight Todoist API v1 client — strictly Inbox-only.
// Calls `/api/todoist/*`, which proxies to `https://api.todoist.com/api/v1/*`
// via Vite dev/preview proxy locally or Vercel Serverless Function in production.

const PROXY_BASE = '/api/todoist';

export interface TodoistProject {
  id: string;
  name: string;
  inbox_project?: boolean;
  is_inbox_project?: boolean;
}

export interface TodoistTask {
  id: string;
  content: string;
  project_id: string;
  is_completed?: boolean;
  checked?: boolean;
  due?: { date?: string } | null;
  dueDate?: string; // normalized YYYY-MM-DD when present
}

export interface TodoistSyncResult {
  inboxProjectId: string;
  tasks: TodoistTask[];
}

interface PaginatedPayload<T> {
  results?: T[];
  next_cursor?: string | null;
}

function extractList<T>(payload: unknown): { items: T[]; nextCursor: string | null } {
  if (Array.isArray(payload)) {
    return { items: payload as T[], nextCursor: null };
  }
  if (payload && typeof payload === 'object') {
    const obj = payload as PaginatedPayload<T>;
    if (Array.isArray(obj.results)) {
      return {
        items: obj.results,
        nextCursor: typeof obj.next_cursor === 'string' && obj.next_cursor ? obj.next_cursor : null,
      };
    }
  }
  return { items: [], nextCursor: null };
}

async function todoistFetch<T = unknown>(
  path: string,
  token: string,
  init: RequestInit = {}
): Promise<T> {
  const cleanToken = token.trim();
  if (!cleanToken) {
    throw new Error('Todoist API token is missing.');
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${cleanToken}`,
    Accept: 'application/json',
  };

  if (init.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  let response: Response;
  try {
    response = await fetch(`${PROXY_BASE}${path}`, {
      ...init,
      headers,
    });
  } catch {
    throw new Error('Network error reaching Todoist proxy. Check your connection.');
  }

  if (response.status === 401 || response.status === 403) {
    throw new Error('Invalid Todoist API token. Check Settings → Integrations → Developer.');
  }
  if (response.status === 429) {
    throw new Error('Todoist rate limit reached. Wait a moment and sync again.');
  }
  if (response.status === 204) {
    return undefined as T;
  }
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(detail ? `Todoist error (${response.status}): ${detail.slice(0, 120)}` : `Todoist error (${response.status}).`);
  }

  const text = await response.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

export async function getInboxProjectId(token: string): Promise<string> {
  let cursor: string | null = null;
  const maxPages = 5;

  for (let page = 0; page < maxPages; page += 1) {
    const query: string = cursor ? `?cursor=${encodeURIComponent(cursor)}` : '';
    const data: unknown = await todoistFetch<unknown>(`/projects${query}`, token);
    const extracted: { items: TodoistProject[]; nextCursor: string | null } =
      extractList<TodoistProject>(data);
    const { items, nextCursor } = extracted;

    const inbox = items.find(
      (p) => p.inbox_project === true || p.is_inbox_project === true
    );
    if (inbox?.id) return String(inbox.id);

    const namedInbox = items.find((p) => p.name?.trim().toLowerCase() === 'inbox');
    if (namedInbox?.id) return String(namedInbox.id);

    if (!nextCursor) break;
    cursor = nextCursor;
  }

  throw new Error('Could not locate your Todoist Inbox project.');
}

export async function fetchInboxTasks(
  token: string,
  knownInboxProjectId?: string
): Promise<TodoistSyncResult> {
  const inboxProjectId = knownInboxProjectId?.trim() || (await getInboxProjectId(token));
  const collected: TodoistTask[] = [];
  let cursor: string | null = null;
  const maxPages = 10;

  for (let page = 0; page < maxPages; page += 1) {
    const params = new URLSearchParams({ project_id: inboxProjectId });
    if (cursor) params.set('cursor', cursor);

    const data: unknown = await todoistFetch<unknown>(`/tasks?${params.toString()}`, token);
    const extracted: { items: TodoistTask[]; nextCursor: string | null } =
      extractList<TodoistTask>(data);
    const { items, nextCursor } = extracted;

    for (const task of items) {
      // Strictly keep active Inbox tasks only
      if (String(task.project_id) !== String(inboxProjectId)) continue;
      if (task.is_completed === true || task.checked === true) continue;
      if (!task.content || !task.content.trim()) continue;
      const rawDue = typeof task.due?.date === 'string' ? task.due.date.slice(0, 10) : undefined;
      const dueDate = rawDue && /^\d{4}-\d{2}-\d{2}$/.test(rawDue) ? rawDue : undefined;
      collected.push({
        id: String(task.id),
        content: task.content.trim(),
        project_id: String(task.project_id),
        dueDate,
      });
    }

    if (!nextCursor) break;
    cursor = nextCursor;
  }

  return { inboxProjectId, tasks: collected };
}

/**
 * Omitting project_id in POST /tasks places the new task directly in Todoist Inbox.
 */
export async function createInboxTask(
  token: string,
  content: string,
  inboxProjectId?: string,
  dueDate?: string
): Promise<TodoistTask> {
  const trimmed = content.trim();
  const payload: Record<string, string> = { content: trimmed };
  if (inboxProjectId?.trim()) {
    payload.project_id = inboxProjectId.trim();
  }
  if (dueDate && /^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
    payload.due_date = dueDate;
  }
  return todoistFetch<TodoistTask>('/tasks', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

interface CompletedItem {
  id?: string | number;
  task_id?: string | number;
  project_id?: string | number;
}

/**
 * Fetches IDs of tasks completed within the last 36 hours (safely inside
 * Todoist Free plan's 7-day history window). Returns an empty Set if the
 * endpoint is unavailable or restricted.
 */
export async function fetchRecentlyCompletedIds(
  token: string,
  inboxProjectId: string
): Promise<Set<string>> {
  const ids = new Set<string>();
  const now = Date.now();
  const since = new Date(now - 36 * 60 * 60 * 1000).toISOString();
  const until = new Date(now + 5 * 60 * 1000).toISOString();
  const params = new URLSearchParams({ since, until });

  try {
    const data = await todoistFetch<unknown>(
      `/tasks/completed/by_completion_date?${params.toString()}`,
      token
    );
    const rawItems: CompletedItem[] = Array.isArray(data)
      ? (data as CompletedItem[])
      : data && typeof data === 'object'
        ? Array.isArray((data as { items?: unknown }).items)
          ? ((data as { items: CompletedItem[] }).items)
          : Array.isArray((data as { results?: unknown }).results)
            ? ((data as { results: CompletedItem[] }).results)
            : []
        : [];

    for (const item of rawItems) {
      if (item.project_id !== undefined && String(item.project_id) !== String(inboxProjectId)) {
        continue;
      }
      const rawId = item.task_id ?? item.id;
      if (rawId !== undefined && rawId !== null && String(rawId)) {
        ids.add(String(rawId));
      }
    }
  } catch {
    // Gracefully fall back to per-task inspection below
  }

  return ids;
}

/**
 * Probes a single Todoist task ID that disappeared from active Inbox.
 * Returns 'completed' ONLY when positively confirmed completed; otherwise 'removed'
 * so deleted or moved tasks NEVER falsely count toward today's green heatmap.
 */
export async function inspectMissingTodoistTask(
  token: string,
  taskId: string,
  inboxProjectId: string
): Promise<'completed' | 'removed'> {
  const cleanToken = token.trim();
  if (!cleanToken) return 'removed';

  try {
    const response = await fetch(`${PROXY_BASE}/tasks/${encodeURIComponent(taskId)}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${cleanToken}`,
        Accept: 'application/json',
      },
    });

    if (response.status === 404 || response.status === 410) {
      return 'removed';
    }
    if (!response.ok) {
      return 'removed';
    }

    const text = await response.text();
    if (!text) return 'removed';
    const data = JSON.parse(text) as {
      checked?: boolean;
      is_completed?: boolean;
      is_deleted?: boolean;
      project_id?: string | number;
    };

    if (data.is_deleted === true) return 'removed';
    if (data.checked === true || data.is_completed === true) return 'completed';
    if (data.project_id !== undefined && String(data.project_id) !== String(inboxProjectId)) {
      return 'removed';
    }
    return 'removed';
  } catch {
    return 'removed';
  }
}

/**
 * Separates tasks missing from active Todoist Inbox into positively confirmed
 * completed IDs vs. deleted/moved/unconfirmed IDs (zero extra API calls when none missing).
 */
export async function classifyMissingTodoistIds(
  token: string,
  missingIds: string[],
  inboxProjectId: string
): Promise<{ completedIds: Set<string>; removedIds: Set<string> }> {
  const completedIds = new Set<string>();
  const removedIds = new Set<string>();

  if (missingIds.length === 0) {
    return { completedIds, removedIds };
  }

  const recentlyCompleted = await fetchRecentlyCompletedIds(token, inboxProjectId);
  const unresolved: string[] = [];

  for (const id of missingIds) {
    if (recentlyCompleted.has(id)) {
      completedIds.add(id);
    } else {
      unresolved.push(id);
    }
  }

  // Cap per-sync single-task probes to protect free-tier rate limits
  const toProbe = unresolved.slice(0, 10);
  const results = await Promise.all(
    toProbe.map(async (id) => ({
      id,
      status: await inspectMissingTodoistTask(token, id, inboxProjectId),
    }))
  );

  for (const res of results) {
    if (res.status === 'completed') completedIds.add(res.id);
    else removedIds.add(res.id);
  }

  // Any overflow beyond probe cap defaults safely to removed (never fake-completed)
  for (const id of unresolved.slice(10)) {
    removedIds.add(id);
  }

  return { completedIds, removedIds };
}

export async function updateTodoistTaskContent(
  token: string,
  taskId: string,
  content: string
): Promise<void> {
  const trimmed = content.trim();
  if (!trimmed) return;
  await todoistFetch<unknown>(`/tasks/${encodeURIComponent(taskId)}`, token, {
    method: 'POST',
    body: JSON.stringify({ content: trimmed }),
  });
}

export async function updateTodoistTaskDueDate(
  token: string,
  taskId: string,
  dueDate: string
): Promise<void> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return;
  await todoistFetch<unknown>(`/tasks/${encodeURIComponent(taskId)}`, token, {
    method: 'POST',
    body: JSON.stringify({ due_date: dueDate }),
  });
}

export async function closeTodoistTask(token: string, taskId: string): Promise<void> {
  await todoistFetch<void>(`/tasks/${encodeURIComponent(taskId)}/close`, token, {
    method: 'POST',
  });
}

export async function reopenTodoistTask(token: string, taskId: string): Promise<void> {
  await todoistFetch<void>(`/tasks/${encodeURIComponent(taskId)}/reopen`, token, {
    method: 'POST',
  });
}

export async function deleteTodoistTask(token: string, taskId: string): Promise<void> {
  await todoistFetch<void>(`/tasks/${encodeURIComponent(taskId)}`, token, {
    method: 'DELETE',
  });
}
