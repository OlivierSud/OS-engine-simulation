# OS Engine Simulation

> Configurateur de moteur thermique avec synthèse sonore procédurale en temps réel,
> export de boucles parfaites pour jeux vidéo, déployé sur GitHub Pages.

**Statut :** phases 1 à 5 implémentées (13 architectures, 5 échappements, 4 inductions, transmission 6 rapports, export WAV/MP3/JSON) — prochaine étape : finitions & E2E (phase 6).

## Ce qui fonctionne déjà

- Page Vite + TypeScript, bilingue FR/EN, responsive.
- Compte-tours SVG, régime numérique, rapport engagé (`N`, `1`–`6`) et vitesse (`km/h`).
- Physique moteur et transmission : démarreur, ralenti régulé, montée en régime au neutre et en charge, embrayage, délai de passage, rev-match au rétrogradage, freinage, rupteur, arrêt.
- 13 architectures : I3, I4, I5, I6, V6 60°, V6 90° odd-fire, V8 cross-plane,
  V8 flat-plane, V10, V12, boxer 4/6 et rotatif 2 rotors.
- 5 échappements (stock, sport, cat-back, ligne directe, course) et 4 inductions
  (atmo, turbo, compresseur, blow-off), sélectionnables séparément et combinables.
- Brap irrégulier au ralenti sur le bi-rotor.
- Curseurs de stututu (intensité et pitch élargi), souffle, sifflement, pops et agressivité, mémorisés par type.
- Synthèse 100 % procédurale dans un `AudioWorklet` : impulsions de combustion,
  filtres d'échappement, saturation, admission, bruit mécanique, pops et stéréo.
- Commandes complètes : gaz maintenu (`Espace`, `W`, `↑`), frein (`S`, `↓`), rapports (`Maj + ↑/↓`, `N` pour neutre, ou boutons tactiles).
- Export sans couture : rendu hors ligne `OfflineAudioContext` via le même worklet, forme d'onde, pré-écoute en boucle, export **WAV** (16/24 bits, chunks `smpl` et `cue`), **MP3** (`@breezystack/lamejs`) et **JSON véhicule** (tous paramètres son, physique, boîte et véhicule).
- Volume et brillance persistants.

Prochaine phase : finitions, tests Playwright et accessibilité (phase 6), détaillées
dans le [plan d'action](doc/05-plan-action.md).

## Objectif

Permettre de :

- configurer une architecture moteur (I3, I4, I6, V6, V8, V10, V12, boxer, rotatif) ;
- entendre le son correspondant en temps réel, sans aucun sample ;
- tester le ralenti, la montée en régime au neutre, le rupteur et les rapports ;
- choisir séparément l'échappement et l'induction, qui modifient le timbre ensemble ;
- exporter une boucle de ralenti en **WAV** (avec points de boucle) ou **MP3** ;
- utiliser le fichier directement dans Unity, Unreal, Godot, Wwise ou FMOD.

## Stack

- Vite + TypeScript
- Web Audio API + AudioWorklet
- OfflineAudioContext pour l'export (phase 5)
- `lamejs` pour le MP3 (phase 5)
- GitHub Actions → GitHub Pages
- Aucun backend

## Démarrage local

Prérequis : **Node.js 22.12+** (npm inclus) et un navigateur avec `AudioWorklet`
(Chrome, Edge, Firefox ou Safari récent).

Double-cliquer sur :

```bat
Lancer-le-site.cmd
```

Le script installe les dépendances au premier lancement, démarre Vite et ouvre
<http://localhost:5173/>.

Équivalent manuel (PowerShell peut bloquer `npm.ps1` : utiliser `npm.cmd`) :

```powershell
npm.cmd install
npm.cmd run dev
```

Pour tester le build de production avec le serveur statique local :

```bat
serve-local.cmd
```

Le site est alors servi sur <http://127.0.0.1:4173/>.

Vérifications :

```powershell
npm.cmd run typecheck
npm.cmd run test
npm.cmd run build
```

## Structure du code

```text
src/
  main.ts                 orchestration UI, clavier, boucle de rendu
  i18n.ts                 dictionnaires FR/EN
  audio/EngineAudio.ts    AudioContext + AudioWorklet
  config/engines.ts       presets architectures + échappements/induction
  physics/EnginePhysics.ts ralenti, couple, rupteur, arrêt, couplage boîte
  physics/Drivetrain.ts    boîte 6 rapports, embrayage, délai et rev-match
  physics/Vehicle.ts       masse, rayon de roue, aéro, freinage, vitesse
  ui/gauge.ts             compte-tours SVG
  styles.css              charte visuelle responsive
public/worklets/engine-processor.js  DSP temps réel et rendu hors ligne
tools/serve.mjs           serveur statique sans dépendance
```

Le même worklet est prévu pour l'export via `OfflineAudioContext` (phase 5).

## Déploiement

Le site est prévu sur :

<https://oliviersud.github.io/OS-engine-simulation/>

Le workflow GitHub Actions est décrit dans
[doc/06-deploiement-et-serveur-local.md](doc/06-deploiement-et-serveur-local.md).

## Documentation

Toute la demande, les spécifications, la recherche moteur, l'architecture, le plan
d'action et le backlog sont dans le dossier [`doc/`](doc/README.md).

| Document | Contenu |
|---|---|
| [Demande initiale](doc/00-demande-initiale.md) | Demande brute et cadrage |
| [Spécifications](doc/01-specifications-fonctionnelles.md) | Exigences, écrans, critères |
| [Architecture](doc/02-architecture-technique.md) | Stack, modules, flux, ADR |
| [Synthèse moteur](doc/03-synthese-sonore-moteur.md) | Acoustique, architectures, échappements |
| [Export & boucle](doc/04-export-et-boucle-parfaite.md) | WAV, MP3, `smpl`, tests |
| [Plan d'action](doc/05-plan-action.md) | Phases 0 à 6 |
| [Déploiement & local](doc/06-deploiement-et-serveur-local.md) | Pages, scripts, dépannage |
| [Analyse du repo de référence](doc/07-analyse-engine-audio.md) | `markeasting/engine-audio` |
| [Interface & charte](doc/08-interface-et-charte.md) | Wireframes, tokens, i18n |
| [Glossaire & références](doc/09-glossaire-et-references.md) | Termes, sources |
| [Backlog](doc/10-backlog.md) | Tâches priorisées |

## Licence

Code prévu sous MIT (à confirmer). Aucun sample audio du repo de référence n'est
réutilisé.
