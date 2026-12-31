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
      collected.push({
        id: String(task.id),
        content: task.content.trim(),
        project_id: String(task.project_id),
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
export async function createInboxTask(token: string, content: string): Promise<TodoistTask> {
  const trimmed = content.trim();
  return todoistFetch<TodoistTask>('/tasks', token, {
    method: 'POST',
    body: JSON.stringify({ content: trimmed }),
  });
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
