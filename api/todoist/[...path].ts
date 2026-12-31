// Vercel Serverless Function proxy for Todoist API v1 (eliminates browser CORS).
// Passes through the caller's own Authorization Bearer token — never stores secrets.

const TODOIST_API_BASE = 'https://api.todoist.com/api/v1';

const ALLOWED_PATH =
  /^(projects|tasks(\/completed\/by_completion_date|\/[A-Za-z0-9_-]+(\/(close|reopen))?)?)$/;

interface ServerlessRequest {
  method?: string;
  url?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
}

interface ServerlessResponse {
  status: (code: number) => ServerlessResponse;
  setHeader: (name: string, value: string) => void;
  send: (body?: string) => void;
  end: () => void;
}

export default async function handler(req: ServerlessRequest, res: ServerlessResponse) {
  const method = (req.method ?? 'GET').toUpperCase();
  if (!['GET', 'POST', 'DELETE', 'OPTIONS'].includes(method)) {
    res.setHeader('Content-Type', 'application/json');
    res.status(405).send(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  if (method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  // Parse subpath primarily from incoming URL pathname (works on Vite/Vercel and Next.js)
  const incomingUrl = new URL(req.url ?? '/', 'http://localhost');
  const fromPath = incomingUrl.pathname.replace(/^\/api\/todoist\/?/, '').replace(/^\/+/, '');
  const rawPath = req.query?.path;
  const pathSegments = Array.isArray(rawPath) ? rawPath : rawPath ? [rawPath] : [];
  const subpath = fromPath || pathSegments.join('/').replace(/^\/+/, '');

  if (!ALLOWED_PATH.test(subpath)) {
    res.setHeader('Content-Type', 'application/json');
    res.status(400).send(JSON.stringify({ error: 'Unsupported Todoist endpoint' }));
    return;
  }

  const authHeader = req.headers.authorization;
  const auth = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!auth || !auth.startsWith('Bearer ')) {
    res.setHeader('Content-Type', 'application/json');
    res.status(401).send(JSON.stringify({ error: 'Missing Authorization Bearer token' }));
    return;
  }

  // Forward original query string except catch-all "path" parameter
  incomingUrl.searchParams.delete('path');
  const queryString = incomingUrl.search;
  const targetUrl = `${TODOIST_API_BASE}/${subpath}${queryString}`;

  const headers: Record<string, string> = {
    Authorization: auth,
    Accept: 'application/json',
  };

  let body: string | undefined;
  if (method === 'POST' && req.body !== undefined && req.body !== null) {
    headers['Content-Type'] = 'application/json';
    body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
  }

  try {
    const upstream = await fetch(targetUrl, { method, headers, body });
    if (upstream.status === 204) {
      res.status(204).end();
      return;
    }
    const contentType = upstream.headers.get('content-type') ?? 'application/json';
    const text = await upstream.text();
    res.setHeader('Content-Type', contentType);
    res.status(upstream.status).send(text);
  } catch {
    res.setHeader('Content-Type', 'application/json');
    res.status(502).send(JSON.stringify({ error: 'Could not reach Todoist API v1' }));
  }
}
