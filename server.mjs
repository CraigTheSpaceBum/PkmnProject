import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createReadStream, statSync } from 'node:fs';

const base = path.dirname(fileURLToPath(import.meta.url));
const host = '127.0.0.1';
const port = Number(process.env.PALLET_PORT || 4173);
const emulatorPort = Number(process.env.PALLET_EMULATOR_PORT || 4174);
const clients = new Set();
let emulator = { connected: false, title: '', code: '', frame: 0, lastAt: 0 };

function broadcast() {
  const message = `event: emulator\ndata: ${JSON.stringify(emulator)}\n\n`;
  for (const response of clients) response.write(message);
}

const emulatorServer = net.createServer(socket => {
  socket.setEncoding('utf8');
  let buffer = '';
  socket.on('data', chunk => {
    buffer += chunk;
    for (let index = buffer.indexOf('\n'); index >= 0; index = buffer.indexOf('\n')) {
      const line = buffer.slice(0, index).trim();
      buffer = buffer.slice(index + 1);
      if (!line) continue;
      try {
        const packet = JSON.parse(line);
        const code = String(packet.code || '').toUpperCase();
        emulator = {
          connected: code === 'BPRE' || code === 'BPGE',
          title: String(packet.title || '').slice(0, 80),
          code,
          frame: Number(packet.frame || 0),
          lastAt: Date.now()
        };
        broadcast();
      } catch { /* Ignore partial or unrelated emulator messages. */ }
    }
  });
  socket.on('close', () => {
    emulator = { ...emulator, connected: false, lastAt: 0 };
    broadcast();
  });
  socket.on('error', () => {});
});

const mime = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.json':'application/json; charset=utf-8', '.lua':'text/plain; charset=utf-8', '.svg':'image/svg+xml', '.png':'image/png' };
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${host}:${port}`);
  if (req.headers.origin === 'null') {
    res.setHeader('access-control-allow-origin', 'null');
    res.setHeader('access-control-allow-headers', 'content-type');
    res.setHeader('access-control-allow-methods', 'GET, POST, OPTIONS');
  }
  if (req.method === 'OPTIONS' && url.pathname.startsWith('/api/')) return res.writeHead(204).end();
  if (req.method === 'GET' && url.pathname === '/api/live') {
    res.writeHead(200, { 'content-type':'text/event-stream', 'cache-control':'no-cache, no-transform', 'connection':'keep-alive', 'x-accel-buffering':'no' });
    res.write(`event: emulator\ndata: ${JSON.stringify(emulator)}\n\n`);
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }
  if (req.method === 'GET' && url.pathname === '/api/health') {
    return json(res, 200, { ok: true, emulatorPort });
  }
  if (req.method === 'GET' && url.pathname === '/api/ollama/models') {
    try {
      const result = await fetch('http://127.0.0.1:11434/api/tags', { signal: AbortSignal.timeout(1600) });
      if (!result.ok) return json(res, 502, { error: `Ollama returned ${result.status}` });
      const data = await result.json();
      return json(res, 200, { models: (data.models || []).map(model => ({ name: model.name })) });
    } catch {
      return json(res, 503, { error:'Ollama is not reachable on this computer.', models:[] });
    }
  }
  if (req.method === 'POST' && url.pathname === '/api/ollama/chat') {
    try {
      const body = await readJson(req);
      const npc = body.npc || {};
      const prompt = String(body.prompt || '').slice(0, 1200);
      const model = String(body.model || '').slice(0, 120);
      if (!prompt || !model) return json(res, 400, { error:'Choose a model and enter a message.' });
      const recent = Array.isArray(npc.memories) ? npc.memories.slice(-8).map(x => `- ${String(x).slice(0,300)}`).join('\n') : 'No memories recorded yet.';
      const system = `You are ${String(npc.name || 'a resident').slice(0,80)}, a person in a cozy life simulation set in the world of Pokémon FireRed. You are ${npc.age || 'an adult'} years old, work as ${String(npc.occupation || 'a resident').slice(0,80)}, and live in ${String(npc.home || 'Kanto').slice(0,80)}. Your personality traits are: ${(npc.traits || []).slice(0,8).join(', ') || 'curious and kind'}. Your family group is ${String(npc.family || 'independent').slice(0,100)}. You travel with: ${(npc.team || []).slice(0,6).join(', ') || 'no Pokémon party'}. Recent memories:\n${recent}\nReply in first person, naturally, in 1–4 short sentences. Keep continuity with your memories. You are a fictional character; never claim to be a real person.`;
      const result = await fetch('http://127.0.0.1:11434/api/chat', {
        method:'POST', headers:{'content-type':'application/json'}, signal:AbortSignal.timeout(120000),
        body:JSON.stringify({ model, stream:false, messages:[{role:'system',content:system},{role:'user',content:prompt}], options:{temperature:0.8} })
      });
      const data = await result.json().catch(() => ({}));
      if (!result.ok) return json(res, 502, { error:data.error || `Ollama returned ${result.status}` });
      return json(res, 200, { reply:data.message?.content || '' });
    } catch (error) {
      return json(res, 502, { error:error.name === 'TimeoutError' ? 'Ollama took too long to reply.' : 'Could not reach Ollama. Check that it is running locally.' });
    }
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error:'Method not allowed' });
  const requested = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  const target = path.resolve(base, `.${requested}`);
  if (target !== base && !target.startsWith(base + path.sep)) return json(res, 403, { error:'Forbidden' });
  try {
    if (!statSync(target).isFile()) return json(res, 404, { error:'Not found' });
    res.writeHead(200, { 'content-type':mime[path.extname(target)] || 'application/octet-stream', 'cache-control':'no-cache' });
    if (req.method === 'HEAD') return res.end();
    createReadStream(target).pipe(res);
  } catch { return json(res, 404, { error:'Not found' }); }
});

function json(res, status, value) {
  res.writeHead(status, { 'content-type':'application/json; charset=utf-8', 'cache-control':'no-store' });
  res.end(JSON.stringify(value));
}
function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk; if (body.length > 400000) reject(new Error('Request too large')); });
    req.on('end', () => { try { resolve(JSON.parse(body || '{}')); } catch { reject(new Error('Invalid JSON')); } });
    req.on('error', reject);
  });
}

server.listen(port, host, () => console.log(`Pallet is ready at http://${host}:${port}`));
emulatorServer.listen(emulatorPort, host, () => console.log(`Waiting for mGBA Lua bridge on ${host}:${emulatorPort}`));
for (const service of [server, emulatorServer]) service.on('error', error => { console.error(error.message); process.exitCode = 1; });

