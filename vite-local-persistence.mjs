import fs from 'node:fs';
import path from 'node:path';

const MAX_BODY_BYTES = 10 * 1024 * 1024; // 10 MB guard

/**
 * Local-only atomic disk persistence middleware for Vite dev & preview servers.
 * Mirrors War Tracker + War Map state to `data/war-tracker-data.json` (gitignored)
 * with a rolling `.bak.json` backup so data survives browser cache clears,
 * localhost port transfers, browser switches, restarts, or moving the folder.
 */
export function localDiskPersistencePlugin() {
  const dataDir = path.resolve(process.cwd(), 'data');
  const primaryFile = path.join(dataDir, 'war-tracker-data.json');
  const backupFile = path.join(dataDir, 'war-tracker-data.bak.json');
  const tempFile = path.join(dataDir, 'war-tracker-data.tmp');

  const attachRoute = (middlewares) => {
    middlewares.use('/api/local-data', (req, res, next) => {
      const method = (req.method ?? 'GET').toUpperCase();

      if (method === 'GET') {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');
        for (const candidate of [primaryFile, backupFile]) {
          try {
            if (fs.existsSync(candidate)) {
              const raw = fs.readFileSync(candidate, 'utf8');
              JSON.parse(raw); // Verify JSON integrity before serving
              res.statusCode = 200;
              res.end(raw);
              return;
            }
          } catch {
            // Fall through to backup copy if primary is ever unreadable
          }
        }
        res.statusCode = 404;
        res.end(JSON.stringify({ ok: false, reason: 'no_snapshot' }));
        return;
      }

      if (method === 'PUT' || method === 'POST') {
        let size = 0;
        const chunks = [];
        req.on('data', (chunk) => {
          size += chunk.length;
          if (size <= MAX_BODY_BYTES) chunks.push(chunk);
        });
        req.on('end', () => {
          res.setHeader('Content-Type', 'application/json');
          if (size > MAX_BODY_BYTES) {
            res.statusCode = 413;
            res.end(JSON.stringify({ ok: false, error: 'Payload too large' }));
            return;
          }
          try {
            const raw = Buffer.concat(chunks).toString('utf8');
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== 'object' || !parsed.tracker || !parsed.warMap) {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, error: 'Invalid snapshot structure' }));
              return;
            }
            fs.mkdirSync(dataDir, { recursive: true });
            const formatted = JSON.stringify(parsed, null, 2);
            // Atomic write: temp -> rolling .bak.json -> rename into primary
            fs.writeFileSync(tempFile, formatted, 'utf8');
            if (fs.existsSync(primaryFile)) {
              try {
                fs.copyFileSync(primaryFile, backupFile);
              } catch {
                // Continue even if backup copy fails
              }
            }
            fs.renameSync(tempFile, primaryFile);
            res.statusCode = 200;
            res.end(JSON.stringify({ ok: true, savedAt: Date.now() }));
          } catch {
            res.statusCode = 400;
            res.end(JSON.stringify({ ok: false, error: 'Invalid JSON payload' }));
          }
        });
        return;
      }

      next();
    });
  };

  return {
    name: 'war-tracker-local-disk-persistence',
    configureServer(server) {
      attachRoute(server.middlewares);
    },
    configurePreviewServer(server) {
      attachRoute(server.middlewares);
    },
  };
}
