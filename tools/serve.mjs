import { exec } from 'node:child_process';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';

const root = resolve(process.argv[2] ?? 'dist');
const port = Number(process.argv[3] ?? 4173);
const host = process.argv[4] ?? '127.0.0.1';
const shouldOpen = process.argv.includes('--open');

const mimeTypes = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.map', 'application/json; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
  ['.ico', 'image/x-icon'],
  ['.woff', 'font/woff'],
  ['.woff2', 'font/woff2'],
  ['.ttf', 'font/ttf'],
  ['.mp3', 'audio/mpeg'],
  ['.wav', 'audio/wav'],
  ['.txt', 'text/plain; charset=utf-8'],
  ['.webmanifest', 'application/manifest+json'],
  ['.wasm', 'application/wasm'],
]);

function send(response, status, message) {
  response.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
  response.end(message);
}

function resolveUrlPath(urlPath) {
  let decoded;

  try {
    decoded = decodeURIComponent(urlPath.split('?')[0].split('#')[0]);
  } catch {
    return null;
  }

  if (decoded.includes('\0')) {
    return null;
  }

  const relative = decoded.replace(/^[/\\]+/, '');
  const candidate = resolve(root, relative);

  if (candidate !== root && !candidate.startsWith(root + sep)) {
    return null;
  }

  return candidate;
}

function resolveFile(urlPath) {
  const candidate = resolveUrlPath(urlPath);

  if (!candidate) {
    return null;
  }

  try {
    if (existsSync(candidate) && statSync(candidate).isFile()) {
      return candidate;
    }

    if (existsSync(candidate) && statSync(candidate).isDirectory()) {
      const index = join(candidate, 'index.html');
      if (existsSync(index) && statSync(index).isFile()) {
        return index;
      }
    }
  } catch {
    return null;
  }

  if (!extname(candidate)) {
    const fallback = join(root, 'index.html');
    if (existsSync(fallback) && statSync(fallback).isFile()) {
      return fallback;
    }
  }

  return null;
}

if (!existsSync(root) || !statSync(root).isDirectory()) {
  console.error(`Build directory not found: ${root}`);
  console.error('Run "npm run build" first.');
  process.exit(1);
}

const server = createServer((request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    send(response, 405, 'Method Not Allowed');
    return;
  }

  if (!request.url) {
    send(response, 400, 'Bad Request');
    return;
  }

  const file = resolveFile(request.url);

  if (!file) {
    send(response, 404, 'Not Found');
    return;
  }

  const extension = extname(file).toLowerCase();
  const contentType = mimeTypes.get(extension) ?? 'application/octet-stream';

  response.writeHead(200, {
    'Content-Type': contentType,
    'Content-Length': statSync(file).size,
    'Cache-Control': 'no-cache',
  });

  if (request.method === 'HEAD') {
    response.end();
    return;
  }

  createReadStream(file).pipe(response);
});

server.listen(port, host, () => {
  const url = `http://${host}:${port}/`;
  console.log(`OS Engine Lab available at ${url}`);
  console.log('Press Ctrl+C to stop.');

  if (shouldOpen) {
    if (process.platform === 'win32') {
      exec(`start "" "${url}"`);
    } else if (process.platform === 'darwin') {
      exec(`open "${url}"`);
    } else {
      exec(`xdg-open "${url}"`);
    }
  }
});
