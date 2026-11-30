# 06 — Déploiement GitHub Pages et serveur local

## 1. Objectif

- Publier automatiquement le site sur GitHub Pages à chaque push sur `main`.
- Permettre de travailler en local sans pousser, via un double-clic.
- Garantir que les chemins d'assets fonctionnent dans les deux contextes.

## 2. URL et type de site

Le dépôt est `OlivierSud/OS-engine-simulation`. C'est un **site de projet** :

```text
https://oliviersud.github.io/OS-engine-simulation/
```

Conséquence : tous les assets doivent être servis sous `/OS-engine-simulation/`,
pas à la racine du domaine. C'est le rôle de `base` dans Vite.

## 3. Configuration Vite

```ts
// vite.config.ts
import { defineConfig } from 'vite';

const base = process.env.BASE_PATH ?? '/';

export default defineConfig({
  base,
  build: { target: 'es2022' },
});
```

| Contexte | `BASE_PATH` | `base` |
|---|---|---|
| Dev local | absent | `/` |
| Build local | absent | `/` |
| CI Pages | `/OS-engine-simulation/` | `/OS-engine-simulation/` |

Le worklet est chargé avec :

```ts
const workletUrl = new URL(
  `${import.meta.env.BASE_URL}worklets/engine-processor.js`,
  window.location.href,
).href;
```

Ainsi, le préfixe est correct en local comme sur Pages.

## 4. Workflow GitHub Actions

Fichier : `.github/workflows/deploy.yml`

```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Setup Node
        uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm

      - name: Install dependencies
        run: npm ci

      - name: Typecheck
        run: npm run typecheck

      - name: Unit tests
        run: npm test

      - name: Build
        run: npm run build
        env:
          BASE_PATH: /${{ github.event.repository.name }}/

      - name: Setup Pages
        uses: actions/configure-pages@v5

      - name: Upload artifact
        uses: actions/upload-pages-artifact@v3
        with:
          path: dist

  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - name: Deploy
        id: deployment
        uses: actions/deploy-pages@v4
```

### 4.1 Points d'attention

- `npm ci` exige un `package-lock.json` à jour. Le générer et le committer.
- `permissions` doit inclure `pages: write` et `id-token: write`.
- `environment: github-pages` peut demander une approbation manuelle la première fois.
- `BASE_PATH` utilise le nom réel du dépôt : si le dépôt est renommé, le chemin
  s'adapte automatiquement.
- Le workflow ne déploie que si le build et le typecheck passent.

## 5. Activation initiale de Pages

1. Ouvrir le dépôt sur GitHub.
2. **Settings** → **Pages**.
3. **Build and deployment** → **Source** : `GitHub Actions`.
4. Pousser sur `main` (ou lancer le workflow manuellement).
5. Vérifier l'onglet **Actions**.
6. Ouvrir l'URL affichée dans l'environnement `github-pages`.

> Cette activation est manuelle et ne se fait qu'une fois. Sans elle, le workflow
> peut réussir mais le site reste inaccessible.

## 6. Lancement local — mode développement

Fichier : `Lancer-le-site.cmd`

```bat
@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 22.12+ is required. Install it from https://nodejs.org/
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Installing dependencies...
  call npm.cmd install
  if errorlevel 1 (
    echo npm install failed.
    pause
    exit /b 1
  )
)

echo Starting OS Engine Lab...
echo The browser should open automatically. Press Ctrl+C to stop.
call npm.cmd run dev -- --open
pause
```

### 6.1 Pourquoi `npm.cmd`

Sous Windows, PowerShell peut bloquer `npm.ps1` à cause de la politique
d'exécution :

```text
Impossible de charger le fichier npm.ps1. Le fichier n'est pas signé numériquement.
```

Un script `.cmd` exécuté par `cmd.exe` résout `npm.cmd`, qui n'est pas concerné.
C'est la raison pour laquelle les scripts utilisent `call npm.cmd`.

## 7. Lancement local — mode production

Fichier : `serve-local.cmd`

```bat
@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 22.12+ is required. Install it from https://nodejs.org/
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Installing dependencies...
  call npm.cmd install
  if errorlevel 1 (
    echo npm install failed.
    pause
    exit /b 1
  )
)

echo Building the production bundle...
call npm.cmd run build
if errorlevel 1 (
  echo Build failed.
  pause
  exit /b 1
)

echo Serving the production build on http://127.0.0.1:4173/
node tools/serve.mjs dist 4173 127.0.0.1 --open
pause
```

## 8. Serveur statique sans dépendance

Fichier : `tools/serve.mjs`

```js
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
```

## 9. Commandes npm

```json
{
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "typecheck": "tsc --noEmit"
  }
}
```

| Commande | Usage |
|---|---|
| `npm run dev` | Développement avec rechargement |
| `npm run build` | Build de production dans `dist/` |
| `npm run preview` | Prévisualisation du build |
| `npm run test` | Tests unitaires Vitest |
| `npm run typecheck` | Vérification TypeScript sans build |

## 10. Dépannage

### 10.1 Page blanche / 404 sur les assets

- Vérifier `base` dans `vite.config.ts`.
- En CI, vérifier `BASE_PATH=/OS-engine-simulation/`.
- Ouvrir la console réseau : les URLs doivent commencer par
  `/OS-engine-simulation/assets/...`.
- Ne pas ouvrir `dist/index.html` en `file://` : les modules et le worklet ne
  fonctionnent pas sans serveur HTTP.

### 10.2 Worklet introuvable

- Vérifier que `public/worklets/engine-processor.js` est copié dans `dist/worklets/`.
- Vérifier l'URL construite avec `import.meta.env.BASE_URL`.
- Vérifier le MIME `text/javascript`.
- En dev, Vite sert `public/` à la racine.

### 10.3 Aucun son

- L'AudioContext doit être créé après un clic (politique d'autoplay).
- Vérifier `ctx.state === 'running'`.
- Vérifier le volume du système et de l'onglet.
- Vérifier que le paramètre `volume` n'est pas à 0.
- Ouvrir la console : erreur d'`addModule`, de node, ou de paramètre.

### 10.4 `npm.ps1` bloqué

- Utiliser les scripts `.cmd` fournis.
- Ou exécuter `npm.cmd` au lieu de `npm`.
- Ne pas modifier la politique d'exécution globale sans raison.

### 10.5 Workflow rouge

- `npm ci` : lock absent ou désynchronisé → lancer `npm install` et committer.
- `permissions` : ajouter `pages: write` et `id-token: write`.
- Pages non activé : Settings → Pages → GitHub Actions.
- Build : lire le log, corriger le typecheck ou l'import.

### 10.6 Ancienne version affichée

- GitHub Pages met en cache ; attendre 1–2 minutes.
- Forcer le rechargement (`Ctrl+F5`).
- Vérifier que le workflow a bien déployé le dernier commit.

## 11. Bonnes pratiques

- Ne jamais committer `node_modules/` ni `dist/`.
- Committer `package-lock.json`.
- Tester le build avec `BASE_PATH` avant de pousser une grosse refonte.
- Garder le workflow rapide (cache npm).
- Vérifier le site public après chaque phase.
- Documenter toute activation manuelle (Pages, environnement).

## 12. Évolutions possibles

- Domaine personnalisé (`CNAME`).
- Déploiement de prévisualisation par branche.
- Cache d'assets versionné.
- Analyse de taille de bundle.
- Déploiement conditionnel aux tests Playwright.
