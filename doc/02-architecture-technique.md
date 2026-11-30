# 02 — Architecture technique

## 1. Vue d'ensemble

```text
┌────────────────────────────────────────────────────────────────────┐
│ Navigateur                                                          │
│                                                                    │
│  Entrées (souris, tactile, clavier)                                │
│        │                                                           │
│        ▼                                                           │
│  ┌──────────────┐   60 Hz     ┌─────────────────┐                  │
│  │   UI (DOM)   │◀────────────│  État applicatif │                  │
│  └──────────────┘             └────────┬────────┘                  │
│                                       │                             │
│                          rpm, throttle│ (AudioParams)               │
│                                       ▼                             │
│  ┌──────────────────┐        ┌──────────────────┐                  │
│  │ Physique moteur  │───────▶│  AudioWorklet    │──────▶ Sortie    │
│  │ 240 Hz fixe      │        │  DSP audio       │        stéréo    │
│  └──────────────────┘        └──────────────────┘                  │
│                                       │                             │
│                                       │ même DSP                    │
│                                       ▼                             │
│  ┌──────────────────┐        ┌──────────────────┐                  │
│  │ Export WAV/MP3   │◀───────│ OfflineAudioCtx  │                  │
│  └──────────────────┘        └──────────────────┘                  │
└────────────────────────────────────────────────────────────────────┘
```

Principe clé : **un seul DSP**, utilisé en temps réel (AudioWorklet) et en rendu
hors ligne (OfflineAudioContext). Cela garantit que le son exporté est exactement
celui entendu dans l'interface.

## 2. Stack

| Couche | Choix | Justification |
|---|---|---|
| Langage | TypeScript strict | Sécurité, refactoring, contrats clairs |
| Build | Vite | Démarrage rapide, build statique, gestion du `base` |
| UI | DOM + CSS + SVG | Pas de framework nécessaire, léger, accessible |
| Audio | Web Audio API + AudioWorklet | Temps réel performant, DSP sur le thread audio |
| Export | OfflineAudioContext + écriture WAV maison | Rendu déterministe, contrôle total du format |
| MP3 | `lamejs` | Encodeur JS, fonctionne côté client |
| Tests | Vitest + Playwright | Unitaires DSP/WAV + E2E navigateur |
| CI/CD | GitHub Actions | Build, tests, déploiement Pages |
| Hébergement | GitHub Pages | Statique, gratuit, versionné |

**Pas de React, pas de librairie UI, pas de backend.** La complexité est dans le
DSP et la physique, pas dans le framework.

## 3. Arborescence cible

```text
OS-engine-simulation/
├─ .github/
│  └─ workflows/
│     └─ deploy.yml
├─ doc/                          # cette documentation
├─ public/
│  └─ worklets/
│     └─ engine-processor.js     # DSP AudioWorklet (JS autonome)
├─ src/
│  ├─ audio/
│  │  ├─ EngineAudio.ts          # contexte, node, paramètres
│  │  └─ dsp/                    # (phase 5) rendu hors ligne partagé
│  ├─ config/
│  │  ├─ engines.ts              # architectures et presets
│  │  └─ exhausts.ts             # systèmes d'échappement
│  ├─ export/
│  │  ├─ WavWriter.ts            # RIFF/WAVE + smpl
│  │  ├─ Mp3Writer.ts            # lamejs
│  │  └─ LoopRenderer.ts         # calcul de boucle + crossfade
│  ├─ physics/
│  │  ├─ EnginePhysics.ts
│  │  ├─ Drivetrain.ts
│  │  └─ Vehicle.ts
│  ├─ ui/
│  │  ├─ Gauge.ts                # SVG compte-tours
│  │  └─ components.ts           # helpers DOM
│  ├─ i18n.ts
│  ├─ main.ts
│  └─ styles.css
├─ tools/
│  └─ serve.mjs                  # serveur statique sans dépendance
├─ index.html
├─ package.json
├─ tsconfig.json
├─ vite.config.ts
├─ Lancer-le-site.cmd
├─ serve-local.cmd
└─ README.md
```

## 4. Modules

### 4.1 `EnginePhysics`

Responsabilités :

- intégration du régime moteur à pas fixe (240 Hz) ;
- courbe de couple, frottements, pompage ;
- régulateur de ralenti (PI avec anti-windup) ;
- rupteur avec coupure temporisée et rebond ;
- démarreur ;
- exposition d'un état immuable pour l'UI.

Contrat :

```ts
class EnginePhysics {
  rpm: number;
  throttle: number;
  running: boolean;
  starting: boolean;
  start(): void;
  stop(): void;
  setThrottle(value: number): void;
  update(dtSeconds: number): void;
}
```

Règles :

- `rpm >= 0` toujours ;
- pas d'explosion numérique (clamp du `dt`, sous-pas fixes) ;
- le régime de ralenti se stabilise même après un coup de gaz ;
- le rupteur coupe le couple, pas le son (le son doit « brouter »).

### 4.2 `Drivetrain` et `Vehicle` (phases 2–4)

- Rapports de boîte, rapport final, rayon de roue.
- Embrayage, inertie ramenée, charge véhicule.
- Passage de vitesse avec délai et rev-match.
- Vitesse véhicule dérivée du régime et du rapport.

### 4.3 `EngineAudio`

Responsabilités :

- créer l'`AudioContext` **après un geste utilisateur** ;
- charger le module AudioWorklet depuis `BASE_URL + worklets/engine-processor.js` ;
- créer l'`AudioWorkletNode`, le gain master, la connexion à la destination ;
- exposer des setters lissés (`setTargetAtTime`) pour `rpm`, `throttle`, `volume`,
  `brightness` ;
- envoyer la configuration DSP (`port.postMessage`) ;
- gérer `resume`, `suspend`, les erreurs et la compatibilité.

Contrat :

```ts
class EngineAudio {
  init(config: AudioEngineConfig): Promise<void>;
  resume(): Promise<void>;
  setRpm(rpm: number): void;
  setThrottle(value: number): void;
  setVolume(value: number): void;
  setBrightness(value: number): void;
  dispose(): void;
}
```

### 4.4 AudioWorklet `engine-processor`

- `parameterDescriptors` : `rpm`, `throttle`, `volume`, `brightness`.
- `rpm`, `throttle`, `brightness` en **a-rate** pour un lissage par échantillon.
- `volume` en **k-rate** (suffisant, moins coûteux).
- Sortie stéréo.
- Message `config` pour changer d'architecture/échappement sans recréer le node.

Paramètres exposés :

| Paramètre | Plage | Rôle |
|---|---|---|
| `rpm` | 0–12 000 | Régime, pilote la fréquence de combustion |
| `throttle` | 0–1 | Charge, brillance, bruit, pops |
| `volume` | 0–1 | Gain master |
| `brightness` | 0–1 | Coupe-haut, saturation, présence |

### 4.5 `LoopRenderer` et `WavWriter` (phase 5)

- Calcule une durée de boucle en nombre entier de cycles.
- Rend `N` échantillons + une queue, puis replie la queue dans le début.
- Applique DC block, normalisation, dithering.
- Écrit un WAV PCM 16/24 bits avec chunk `smpl` et `cue `.
- Encode le MP3 avec `lamejs` et signale la limite gapless.

Voir [04-export-et-boucle-parfaite.md](04-export-et-boucle-parfaite.md).

## 5. Flux de données

### 5.1 Temps réel

```text
pointerdown / keydown
  → throttleTarget = 1
  → boucle rAF (60 Hz)
      → EnginePhysics.update(dt)
      → audio.setRpm(physics.rpm)
      → audio.setThrottle(physics.throttle)
      → audio.setVolume(volume × fade)
      → UI : aiguille, RPM, papillon, état
  → AudioParam (a-rate) lissé
  → AudioWorklet.process()
      → phase vilebrequin
      → impulsions de combustion
      → filtres échappement / admission / mécanique
      → saturation, gain, stéréo
  → destination
```

### 5.2 Export

```text
Clic « Générer »
  → calcul de N échantillons (cycles entiers)
  → OfflineAudioContext(N + queue, fs)
  → même AudioWorklet, paramètres fixes (rpm ralenti, throttle 0)
  → startRendering()
  → repli de la queue (crossfade)
  → DC block + normalisation + dither
  → WavWriter / Mp3Writer
  → Blob → URL → téléchargement
```

## 6. Machine à états

```text
        start()                  rpm >= seuil
 OFF ───────────▶ STARTING ─────────────────▶ RUNNING
  ▲                  │                          │
  │                  │ stop()                   │ stop()
  │                  ▼                          ▼
  └──── rpm ~ 0 ── STOPPING ◀──────────────────┘
```

| État | Audio | Papillon | UI |
|---|---|---|---|
| `OFF` | muet | désactivé | bouton « Démarrer » |
| `STARTING` | fade-in | désactivé | « Démarrage… » |
| `RUNNING` | actif | actif | « Couper », voyant rupteur |
| `STOPPING` | fade-out | désactivé | « Arrêt… » |

## 7. Contrats et conventions

- **Unités** : SI. Régime en tr/min, angles en radians, temps en secondes,
  fréquences en hertz, gains linéaires.
- **Audio** : échantillons Float32 dans `[-1, 1]`, pas de NaN/Inf.
- **Paramètres** : toujours lissés (`setTargetAtTime`) pour éviter les zipper noise.
- **Configuration** : objets immuables, validés au chargement.
- **UI** : aucun texte visible en dur ; tout passe par `i18n.ts`.
- **DOM** : IDs stables, `data-i18n` pour les textes, `aria-*` pour l'accessibilité.
- **Persistance** : clés préfixées `os-engine:` dans `localStorage`.
- **Erreurs** : jamais silencieuses ; message UI + `console.error`.

## 8. Build et chemins

Le site est un **site de projet** GitHub Pages :

```text
https://oliviersud.github.io/OS-engine-simulation/
```

Donc les assets doivent être servis sous `/OS-engine-simulation/`.

`vite.config.ts` :

```ts
import { defineConfig } from 'vite';

export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  build: { target: 'es2022' },
});
```

- En local : `BASE_PATH` absent → `base = '/'`.
- En CI : `BASE_PATH=/OS-engine-simulation/`.
- Le worklet est chargé avec `import.meta.env.BASE_URL`, donc le préfixe est
  automatiquement correct.

## 9. Tests

| Niveau | Outil | Cibles |
|---|---|---|
| Unitaire | Vitest | formules de régime, durée de boucle, en-tête WAV, chunk `smpl` |
| DSP | Vitest + rendu offline | RMS, peak, DC, continuité de boucle, spectre par preset |
| UI | Playwright | démarrage audio, throttle, changement de langue, export |
| Build | `tsc --noEmit` + `vite build` | types, assets, base path |
| CI | GitHub Actions | tout ce qui précède avant déploiement |

Tests critiques :

- **T-01** : la boucle fait exactement `N` échantillons.
- **T-02** : la discontinuité au point de boucle est < seuil.
- **T-03** : le pic est ≤ −1 dBFS après normalisation.
- **T-04** : le DC offset est < −60 dBFS.
- **T-05** : aucun NaN/Inf dans le buffer.
- **T-06** : le WAV est lisible par `ffprobe`/Audacity.
- **T-07** : le chunk `smpl` contient start=0 et end=N−1.
- **T-08** : le changement de langue ne laisse aucun texte français en mode EN.

## 10. Performance

Budget par bloc de 128 échantillons à 48 kHz (2,67 ms) :

| Étage | Budget |
|---|---|
| Boucle cylindres + enveloppes | < 0,6 ms |
| Filtres biquad (6) | < 0,4 ms |
| Bruit + mécanique | < 0,3 ms |
| Saturation + sortie | < 0,2 ms |
| Marge | > 1 ms |

Optimisations prévues :

- coefficients de filtres recalculés **par bloc**, pas par échantillon ;
- enveloppes récursives plutôt qu'`exp` par échantillon si nécessaire ;
- pas d'allocation dans `process()` ;
- buffers préalloués ;
- `volume` en k-rate ;
- rendu offline en Worker pour ne pas bloquer l'UI (phase 5).

## 11. Compatibilité et dégradation

| Cas | Comportement |
|---|---|
| Pas de Web Audio | Message d'erreur clair, UI consultable |
| Pas d'AudioWorklet | Message + fallback éventuel ScriptProcessor (non prioritaire) |
| Contexte suspendu | Reprise au clic |
| Onglet caché | `visibilitychange` → suspension pour économiser |
| Mobile | UI tactile, pas de hover obligatoire |
| Safari | Vérifier `webkitAudioContext`, autoplay, worklet |
| Réduction de mouvement | Animations réduites |

## 12. Sécurité et vie privée

- Aucun appel réseau après le chargement (hors GitHub Pages).
- Aucun cookie, aucun analytics par défaut.
- Aucun `eval`, aucune injection de HTML utilisateur.
- Les noms de presets et textes i18n sont statiques.
- Les fichiers exportés restent locaux (Blob + download).
- Si partage d'URL : encoder uniquement des paramètres numériques validés.

## 13. Décisions d'architecture (ADR)

### ADR-001 — Vite + TypeScript sans framework

**Contexte** : UI riche mais pas de routing, audio temps réel, build statique.
**Décision** : Vite + TypeScript, DOM natif.
**Conséquences** : bundle léger, contrôle total, un peu plus de code UI à écrire.

### ADR-002 — Synthèse 100 % procédurale

**Contexte** : le repo de référence utilise des WAV lourds et probablement non
licenciés pour un usage générique ; le projet doit être paramétrable.
**Décision** : aucun sample, tout est synthétisé.
**Conséquences** : plus de travail de modélisation, mais export propre, poids
minimal, licence maîtrisée.

### ADR-003 — AudioWorklet + OfflineAudioContext

**Contexte** : il faut le même son en écoute et en export, sans glitch.
**Décision** : le DSP vit dans un AudioWorklet, utilisé aussi en rendu offline.
**Conséquences** : code DSP autonome en JS dans `public/worklets`, paramètres
`AudioParam` pour l'automation.

### ADR-004 — Paramètres audio plutôt que messages par échantillon

**Contexte** : le thread principal tourne à 60 Hz, l'audio à 48 kHz.
**Décision** : `rpm`, `throttle`, `brightness` sont des `AudioParam` a-rate,
lissés par `setTargetAtTime` et par un one-pole dans le worklet.
**Conséquences** : pas de zipper noise, automation offline possible.

### ADR-005 — WAV comme format de référence

**Contexte** : le MP3 n'est pas gapless sans métadonnées d'encodeur.
**Décision** : WAV PCM avec `smpl` est le format principal ; MP3 est un confort.
**Conséquences** : l'UI recommande le WAV pour les jeux, le MP3 pour l'écoute.

### ADR-006 — Pas de backend

**Contexte** : GitHub Pages est statique.
**Décision** : tout tourne côté client ; pas de comptes, pas de cloud.
**Conséquences** : pas de sauvegarde serveur, mais simplicité et vie privée.

## 14. Dette technique anticipée

| Dette | Raison | Plan |
|---|---|---|
| DSP dupliqué entre worklet et tests | Worklet autonome | Extraire un module partagé testable en phase 5 |
| Modèle physique simplifié | Priorité au son | Affiner en phase 4 |
| Pas de fallback ScriptProcessor | AudioWorklet bien supporté | Ajouter si besoin |
| MP3 non gapless | Limite lamejs | Documenter, privilégier WAV |
| Presets « célèbres » approximatifs | Pas de samples réels | Nommer « inspiré de », pas « officiel » |
