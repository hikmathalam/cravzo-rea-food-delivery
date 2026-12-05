import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ApiError, openStore } from './store.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const cookieName = 'cravzo_session';
const assetFiles = new Map([
  ['/', ['src/prototype-assets/index.html', 'text/html; charset=utf-8']],
  ['/styles.css', ['src/prototype-assets/styles.css', 'text/css; charset=utf-8']],
  ['/app.js', ['src/prototype-assets/app.js', 'text/javascript; charset=utf-8']],
  ['/food.png', ['public/food.png', 'image/png']],
]);
const maxBody = 8 * 1024;

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

function method(req, res, allowed) {
  if (allowed.includes(req.method)) return;
  res.setHeader('Allow', allowed.join(', '));
  throw new ApiError(405, 'METHOD_NOT_ALLOWED', 'This method is not available for the requested path.');
}

function requireSameOrigin(req) {
  if (req.headers['sec-fetch-site'] === 'cross-site' ||
    (req.headers.origin && req.headers.origin !== `http://${req.headers.host}`)) {
    throw new ApiError(403, 'ORIGIN_REJECTED', 'Use the Cravzo page to submit changes.');
  }
}

async function readJson(req) {
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    req.resume();
    throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Send an application/json request.');
  }
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > maxBody) {
      req.resume();
      throw new ApiError(413, 'BODY_TOO_LARGE', 'This request exceeds 8 KiB.');
    }
    chunks.push(chunk);
  }
  let value;
  try {
    value = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new ApiError(400, 'INVALID_JSON', 'Send a valid JSON object.');
  }
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new ApiError(400, 'INVALID_INPUT', 'Send a JSON object.');
  }
  return value;
}

function sessionCookie(req) {
  const parts = req.headers.cookie?.split(';') ?? [];
  const prefix = cookieName + '=';
  const value = parts.map((part) => part.trim()).find((part) => part.startsWith(prefix))?.slice(prefix.length);
  return /^[a-f0-9-]{36}$/.test(value ?? '') ? value : null;
}

export function createCravzo({ filename = resolve(root, 'data/cravzo.sqlite'), clock, stageMs } = {}) {
  const store = openStore({ filename, clock, stageMs });
  const server = createServer({ requestTimeout: 15000 }, async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy', "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    try {
      const url = new URL(req.url, 'http://localhost');
      const path = url.pathname;
      if (!path.startsWith('/api/')) {
        const asset = assetFiles.get(path);
        if (!asset) throw new ApiError(404, 'NOT_FOUND', 'Page not found.');
        method(req, res, ['GET', 'HEAD']);
        let body;
        try {
          body = await readFile(resolve(root, asset[0]));
        } catch (error) {
          if (error.code === 'ENOENT') throw new ApiError(404, 'NOT_FOUND', 'Asset not found.');
          throw error;
        }
        res.writeHead(200, { 'Content-Type': asset[1], 'Content-Length': body.length, 'Cache-Control': 'no-cache' });
        res.end(req.method === 'HEAD' ? undefined : body);
        return;
      }

      if (req.method !== 'GET') requireSameOrigin(req);
      const active = store.session(sessionCookie(req));
      if (active.fresh) {
        res.setHeader('Set-Cookie', `${cookieName}=${active.id}; Path=/; HttpOnly; SameSite=Strict; Max-Age=2592000`);
      }

      if (path === '/api/locations') {
        method(req, res, ['GET']);
        return json(res, 200, { locations: store.locations() });
      }
      if (path === '/api/session') {
        method(req, res, ['GET']);
        return json(res, 200, store.state(active.id));
      }
      if (path === '/api/location') {
        method(req, res, ['PUT']);
        return json(res, 200, store.changeLocation(active.id, await readJson(req)));
      }
      if (path === '/api/restaurants') {
        method(req, res, ['GET']);
        return json(res, 200, { restaurants: store.restaurants(active.id) });
      }
      if (path.startsWith('/api/restaurants/') && path.split('/').length === 4) {
        method(req, res, ['GET']);
        return json(res, 200, store.restaurantMenu(active.id, path.split('/').at(-1)));
      }
      if (path === '/api/search') {
        method(req, res, ['GET']);
        return json(res, 200, store.search(active.id, url.searchParams.get('q') ?? ''));
      }
      if (path.startsWith('/api/cart/items/') && path.split('/').length === 5) {
        method(req, res, ['PUT']);
        return json(res, 200, store.setCartItem(active.id, path.split('/').at(-1), await readJson(req)));
      }
      if (path === '/api/checkout') {
        method(req, res, ['POST']);
        const { order, replay } = store.checkout(active.id, req.headers['idempotency-key'], await readJson(req));
        return json(res, replay ? 200 : 201, { order, state: store.state(active.id) });
      }
      if (path === '/api/orders') {
        method(req, res, ['GET']);
        return json(res, 200, { orders: store.orders(active.id) });
      }
      if (path.startsWith('/api/orders/') && path.split('/').length === 4) {
        method(req, res, ['GET']);
        return json(res, 200, { order: store.order(active.id, path.split('/').at(-1)) });
      }
      throw new ApiError(404, 'NOT_FOUND', 'API route not found.');
    } catch (error) {
      if (error instanceof ApiError) {
        return json(res, error.status, { error: { code: error.code, message: error.message }, state: error.state });
      }
      console.error('Cravzo request failed:', error.code ?? error.name);
      return json(res, 500, { error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Try again.' } });
    }
  });
  server.once('close', () => store.close());
  return server;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 3000);
  const seconds = Number(process.env.CRAVZO_STAGE_SECONDS ?? 15);
  if (!Number.isInteger(port) || port < 1 || port > 65535 || !Number.isInteger(seconds) || seconds < 1 || seconds > 3600) {
    throw new Error('Use a PORT from 1 to 65535 and CRAVZO_STAGE_SECONDS from 1 to 3600.');
  }
  const configuredDb = process.env.CRAVZO_DB_PATH ?? 'data/cravzo.sqlite';
  const filename = isAbsolute(configuredDb) ? configuredDb : resolve(root, configuredDb);
  const server = createCravzo({ filename, stageMs: seconds * 1000 });
  server.listen(port, '127.0.0.1', () => console.log(`Cravzo is ready at http://127.0.0.1:${port}`));
}
