const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const url = require('url');

const PORT = Number(process.env.PORT) || 3456;
const ROOT_DIR = __dirname;
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
const SEED_FILE = path.join(DATA_DIR, 'seed-data.json');
const DB_FILE = path.join(DATA_DIR, 'crm-data.json');
const CONFIG_FILE = path.join(DATA_DIR, 'storage-config.json');
const AI_CONFIG_FILE = path.join(DATA_DIR, 'ai-config.json');

function generateQuizWithGemini({ difficulty, topic }) {
  return new Promise(async (resolve, reject) => {
    let keys = [];
    try {
      if (fs.existsSync(AI_CONFIG_FILE)) {
        const cfg = JSON.parse(fs.readFileSync(AI_CONFIG_FILE, 'utf8'));
        if (Array.isArray(cfg.apiKeys)) keys = cfg.apiKeys.filter(Boolean);
      }
    } catch (_) {}
    if (!keys.length) return reject(new Error('No local quiz generator key configured.'));

    const prompt = [
      'Create exactly 10 multiple-choice quiz questions in very simple, friendly everyday English for students learning CRM and L1 Helpdesk (Module 9).',
      `Difficulty: ${difficulty || 'Medium'}.`,
      `Topic: ${topic || 'CRM, Leads, Deals, Tickets, L1 Helpdesk, Help Guides, Security'}.`,
      'Return ONLY valid JSON with shape: {"questions":[{"q":"question text without number prefix","opts":["A","B","C","D"],"a":0,"explain":"one short simple sentence explaining why"}]}.',
      'Vary correct answer index a across 0, 1, 2, 3.',
    ].join(' ');

    const models = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-4-hydrogen'];
    for (const model of models) {
      for (const key of keys) {
        try {
          const body = JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: 'application/json' },
          });
          const res = await new Promise((res2, rej2) => {
            const req = https.request({
              hostname: 'generativelanguage.googleapis.com',
              path: `/v1beta/models/${encodeURIComponent(model)}:generateContent`,
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key, 'Content-Length': Buffer.byteLength(body) },
              timeout: 45000,
            }, (resp) => {
              let b = '';
              resp.on('data', (c) => { b += c; });
              resp.on('end', () => {
                if (resp.statusCode !== 200) return rej2(new Error(`HTTP ${resp.statusCode}`));
                try {
                  const j = JSON.parse(b);
                  const txt = j.candidates[0].content.parts.map((p) => p.text || '').join('');
                  res2(JSON.parse(txt));
                } catch (e) { rej2(e); }
              });
            });
            req.on('error', rej2);
            req.on('timeout', () => req.destroy(new Error('timeout')));
            req.write(body);
            req.end();
          });
          const qs = (res.questions || []).slice(0, 10).map((q) => ({
            q: String(q.q || '').replace(/^\d+[\).\s]+/, '').trim(),
            opts: (q.opts || []).slice(0, 4).map((o) => String(o)),
            a: Number.isInteger(q.a) && q.a >= 0 && q.a <= 3 ? q.a : 0,
            explain: String(q.explain || ''),
          }));
          if (qs.length >= 10) return resolve(qs);
        } catch (_) {}
      }
    }
    reject(new Error('Could not reach quiz generator right now. Please try again.'));
  });
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
};

function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE) && fs.existsSync(SEED_FILE)) {
    fs.copyFileSync(SEED_FILE, DB_FILE);
  }
}

function readConfig() {
  try {
    if (fs.existsSync(CONFIG_FILE)) return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
  } catch (_) {}
  return { syncFolder: '', autoBackup: true };
}

function writeConfig(cfg) {
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2), 'utf8');
}

function readDB() {
  ensureDirs();
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch (_) {
    if (fs.existsSync(SEED_FILE)) {
      const seed = JSON.parse(fs.readFileSync(SEED_FILE, 'utf8'));
      fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2), 'utf8');
      return seed;
    }
    return {};
  }
}

function getDBVersion() {
  ensureDirs();
  try {
    const st = fs.statSync(DB_FILE);
    return { ok: true, mtimeMs: st.mtimeMs, size: st.size };
  } catch (_) {
    return { ok: true, mtimeMs: 0, size: 0 };
  }
}

function writeDB(dbObj) {
  ensureDirs();
  dbObj.meta = dbObj.meta || {};
  dbObj.meta.lastUpdated = new Date().toISOString();
  const formatted = JSON.stringify(dbObj, null, 2);
  fs.writeFileSync(DB_FILE, formatted, 'utf8');

  const cfg = readConfig();
  let syncResult = null;
  if (cfg.syncFolder && cfg.syncFolder.trim()) {
    try {
      const folder = cfg.syncFolder.trim();
      if (!fs.existsSync(folder)) fs.mkdirSync(folder, { recursive: true });
      const mirrorPath = path.join(folder, 'nls-crm-data-latest.json');
      fs.writeFileSync(mirrorPath, formatted, 'utf8');
      syncResult = { ok: true, path: mirrorPath };
    } catch (err) {
      syncResult = { ok: false, error: err.message };
    }
  }
  return { mtimeMs: getDBVersion().mtimeMs, syncResult };
}

function saveBackupSnapshot(rawJson, label = 'auto') {
  ensureDirs();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const fileName = `nls-crm-${label}-${stamp}.json`;
  const target = path.join(BACKUP_DIR, fileName);
  fs.writeFileSync(target, rawJson, 'utf8');

  const files = fs.readdirSync(BACKUP_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => ({ name: f, mtime: fs.statSync(path.join(BACKUP_DIR, f)).mtimeMs }))
    .sort((a, b) => b.mtime - a.mtime);
  for (const old of files.slice(25)) {
    try { fs.unlinkSync(path.join(BACKUP_DIR, old.name)); } catch (_) {}
  }
  return { fileName, target };
}

function sendJSON(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(payload));
}

function readBody(req, maxBytes = 10 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) { reject(new Error('Payload too large')); req.destroy(); return; }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function serveStatic(req, res, pathname) {
  const cleanPath = pathname === '/' ? '/index.html' : pathname;
  const resolved = path.normalize(path.join(PUBLIC_DIR, cleanPath));
  if (!resolved.startsWith(PUBLIC_DIR)) { res.writeHead(403); res.end('Forbidden'); return; }
  fs.readFile(resolved, (err, content) => {
    if (err) {
      res.writeHead(err.code === 'ENOENT' ? 404 : 500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(err.code === 'ENOENT' ? 'Not found' : 'Server error');
      return;
    }
    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(content);
  });
}

function listBackups() {
  ensureDirs();
  return fs.readdirSync(BACKUP_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => { const st = fs.statSync(path.join(BACKUP_DIR, f)); return { name: f, sizeBytes: st.size, createdAt: st.mtime.toISOString() }; })
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

const server = http.createServer(async (req, res) => {
  const parsed = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = parsed.pathname || '/';

  res.setHeader('Access-Control-Allow-Origin', `http://localhost:${PORT}`);
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

  try {
    if (pathname === '/api/health' && req.method === 'GET') {
      return sendJSON(res, 200, { ok: true, appName: 'NLS CRM', version: '5.0.0-final', backupCount: listBackups().length });
    }
    if (pathname === '/api/version' && req.method === 'GET') {
      return sendJSON(res, 200, getDBVersion());
    }
    if (pathname === '/api/data' && req.method === 'GET') {
      return sendJSON(res, 200, { ok: true, data: readDB(), mtimeMs: getDBVersion().mtimeMs, storageConfig: readConfig() });
    }
    if (pathname === '/api/data' && req.method === 'PUT') {
      const parsedBody = JSON.parse(await readBody(req));
      if (!parsedBody || typeof parsedBody !== 'object') return sendJSON(res, 400, { ok: false, error: 'Invalid JSON data' });
      const { mtimeMs, syncResult } = writeDB(parsedBody);
      return sendJSON(res, 200, { ok: true, mtimeMs, savedAt: new Date().toISOString(), syncResult });
    }
    if (pathname === '/api/backup' && req.method === 'POST') {
      const result = saveBackupSnapshot(JSON.stringify(readDB(), null, 2), 'manual');
      return sendJSON(res, 200, { ok: true, ...result, backups: listBackups() });
    }
    if (pathname === '/api/reset' && req.method === 'POST') {
      if (fs.existsSync(DB_FILE)) saveBackupSnapshot(fs.readFileSync(DB_FILE, 'utf8'), 'pre-clear');
      const seed = JSON.parse(fs.readFileSync(SEED_FILE, 'utf8'));
      const { mtimeMs } = writeDB(seed);
      return sendJSON(res, 200, { ok: true, data: seed, mtimeMs });
    }
    if (pathname === '/api/storage-config' && req.method === 'POST') {
      const incoming = JSON.parse((await readBody(req)) || '{}');
      const current = readConfig();
      const updated = { ...current, syncFolder: typeof incoming.syncFolder === 'string' ? incoming.syncFolder.trim() : current.syncFolder };
      if (updated.syncFolder) {
        if (!fs.existsSync(updated.syncFolder)) fs.mkdirSync(updated.syncFolder, { recursive: true });
        fs.writeFileSync(path.join(updated.syncFolder, 'nls-crm-data-latest.json'), JSON.stringify(readDB(), null, 2), 'utf8');
      }
      writeConfig(updated);
      return sendJSON(res, 200, { ok: true, storageConfig: updated });
    }
    if (pathname === '/api/quiz/generate' && req.method === 'POST') {
      const incoming = JSON.parse((await readBody(req)) || '{}');
      const difficulty = ['Easy', 'Medium', 'Hard'].includes(incoming.difficulty) ? incoming.difficulty : 'Medium';
      const topic = String(incoming.topic || 'CRM, L1 Helpdesk & Service Workflows').slice(0, 140);
      const questions = await generateQuizWithGemini({ difficulty, topic });
      return sendJSON(res, 200, { ok: true, difficulty, topic, questions });
    }
    return serveStatic(req, res, pathname);
  } catch (err) {
    return sendJSON(res, 500, { ok: false, error: err.message });
  }
});

ensureDirs();
server.listen(PORT, '127.0.0.1', () => {
  console.log(`NLS CRM (Final) running at http://localhost:${PORT}`);
});
