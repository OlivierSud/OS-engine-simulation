# 09 — Glossaire et références

## 1. Glossaire

| Terme FR | Terme EN | Définition |
|---|---|---|
| Admission | Intake | Phase où le mélange air/carburant entre dans le cylindre |
| Aiguille | Needle | Indicateur du compte-tours |
| Architecture | Engine layout | Organisation des cylindres (I4, V8, boxer…) |
| Arbre à cames | Camshaft | Commande l'ouverture des soupapes, tourne à la moitié du vilebrequin |
| Banc | Bank | Groupe de cylindres d'un côté d'un moteur en V |
| Boucle parfaite | Seamless loop | Boucle sans clic, gap ni saut de phase |
| Brillance | Brightness | Contenu en hautes fréquences |
| Catalyseur | Catalytic converter | Dispositif de dépollution, filtre acoustique |
| Chunk | Chunk | Bloc de données dans un fichier WAV |
| Collecteur | Header / manifold | Tubes qui rassemblent les gaz d'échappement |
| Compte-tours | Tachometer | Instrument affichant le régime |
| Couple | Torque | Moment de force du moteur (N·m) |
| Crossfade | Crossfade | Fondu enchaîné entre deux signaux |
| Cylindrée | Displacement | Volume total balayé par les pistons |
| DC offset | DC offset | Composante continue indésirable |
| Dithering | Dithering | Bruit de quantification pour améliorer la conversion |
| Échappement | Exhaust | Système d'évacuation des gaz brûlés |
| Embrayage | Clutch | Liaison moteur / transmission |
| Firing order | Firing order | Ordre d'allumage des cylindres |
| Fréquence de tir | Firing frequency | Nombre d'impulsions de combustion par seconde |
| Gapless | Gapless | Lecture sans silence entre deux fichiers |
| Helmholtz | Helmholtz resonator | Résonateur acoustique à cavité |
| Impulsion | Pulse | Pic de pression d'échappement |
| Inertie | Inertia | Résistance au changement de régime (kg·m²) |
| Limiteur / rupteur | Rev limiter | Coupure à régime maximal |
| Loudness | Loudness | Perception du volume |
| MP3 | MP3 | Format audio compressé avec perte |
| Neutral / point mort | Neutral | Rapport sans transmission |
| Ordre moteur | Engine order | Multiple de la fréquence de rotation |
| Overrun | Overrun | Décélération papillon fermé, pops d'échappement |
| Papillon | Throttle | Contrôle de l'air admis |
| PCM | PCM | Modulation par impulsions codées, audio non compressé |
| Point de boucle | Loop point | Position de début/fin d'une boucle |
| Rapport final | Final drive | Réduction finale avant les roues |
| Ralenti | Idle | Régime minimal stabilisé |
| Résonance | Resonance | Amplification d'une fréquence |
| Rumble | Rumble | Grondement grave, typique boxer |
| `smpl` | Sample chunk | Chunk WAV contenant les points de boucle |
| Saturation | Saturation | Distorsion douce, ajout d'harmoniques |
| Tir irrégulier | Odd-fire | Impulsions non équidistantes |
| Turbo | Turbocharger | Compresseur entraîné par les gaz d'échappement |
| Vilebrequin | Crankshaft | Arbre qui convertit le mouvement des pistons |
| WAV | WAV | Format audio PCM non compressé |
| Wankel / rotatif | Rotary engine | Moteur à piston rotatif |
| X-pipe / H-pipe | X-pipe / H-pipe | Éléments de couplage des bancs d'échappement |

## 2. Références techniques

### 2.1 Projet de référence

- **markeasting/engine-audio** — <https://github.com/markeasting/engine-audio>
  - Démo : <https://markeasting.github.io/engine/>
  - Licence code : MIT.
  - Approche : samples + crossfade + detune.
  - Analyse détaillée : [07-analyse-engine-audio.md](07-analyse-engine-audio.md).

### 2.2 Web Audio

- MDN — `AudioContext` :
  <https://developer.mozilla.org/en-US/docs/Web/API/AudioContext>
- MDN — `AudioWorkletNode` :
  <https://developer.mozilla.org/en-US/docs/Web/API/AudioWorkletNode>
- MDN — `AudioWorkletProcessor` :
  <https://developer.mozilla.org/en-US/docs/Web/API/AudioWorkletProcessor>
- MDN — `OfflineAudioContext` :
  <https://developer.mozilla.org/en-US/docs/Web/API/OfflineAudioContext>
- MDN — `AudioParam` :
  <https://developer.mozilla.org/en-US/docs/Web/API/AudioParam>
- MDN — Autoplay :
  <https://developer.mozilla.org/en-US/docs/Web/Media/Autoplay_guide>

### 2.3 Formats audio

- WAV / RIFF :
  <https://www.mmsp.ece.mcgill.ca/Documents/AudioFormats/WAVE/WAVE.html>
- Chunk `smpl` :
  <https://www.recordingblogs.com/wiki/sample-chunk-of-a-wave-file>
- Chunk `cue ` :
  <https://www.recordingblogs.com/wiki/cue-chunk-of-a-wave-file>
- `lamejs` :
  <https://github.com/zhuker/lamejs>
- Gapless MP3 / LAME tag :
  <https://lame.sourceforge.io/>

### 2.4 Moteurs et acoustique

- Ordres moteur, NVH : notions d'ingénierie automobile (engine order, firing order,
  intake/exhaust noise).
- Résonance quart d'onde : `f = c / (4L)`.
- Résonateur de Helmholtz : `f = (c/2π) × sqrt(A/(V·L))`.
- Fréquence de tir : `RPM/120 × N`.
- Turbo : fréquence de passage des aubes `RPM_turbo/60 × nombre_d_aubes`.

> Les références en ligne sur l'acoustique moteur sont nombreuses mais souvent
> payantes ou issues de forums. Les formules ci-dessus suffisent au modèle
> paramétrique ; la calibration finale se fait à l'oreille et par mesures.

### 2.5 Outils

- Vite : <https://vitejs.dev/>
- TypeScript : <https://www.typescriptlang.org/>
- Vitest : <https://vitest.dev/>
- Playwright : <https://playwright.dev/>
- GitHub Pages : <https://docs.github.com/pages>
- GitHub Actions : <https://docs.github.com/actions>

## 3. Hypothèses

| # | Hypothèse | Impact si fausse |
|---|---|---|
| H-01 | Le public utilise un navigateur récent avec AudioWorklet | Fallback nécessaire |
| H-02 | GitHub Pages reste disponible et gratuit | Hébergement alternatif |
| H-03 | Le rendu offline est plus rapide que le temps réel | Export plus lent, UI de progression |
| H-04 | Un modèle paramétrique suffit pour un rendu crédible | Nécessité de samples ou de DSP plus poussé |
| H-05 | Le MP3 n'est pas critique pour les jeux | WAV suffit |
| H-06 | L'utilisateur accepte un geste de démarrage audio | Pas de son automatique |
| H-07 | Les navigateurs mobiles supportent AudioWorklet | Réduction de fonctionnalités |

## 4. Questions ouvertes

| # | Question | Décision | Échéance |
|---|---|---|---|
| Q-01 | Licence finale du code | MIT proposé | Avant publication |
| Q-02 | Nom du produit | « OS Engine Lab » proposé | Phase 6 |
| Q-03 | Export OGG/FLAC | À évaluer | Après phase 5 |
| Q-04 | Partage par URL | Could | Phase 6 |
| Q-05 | Mode batch | Could | Après phase 5 |
| Q-06 | Gamepad | Could | Phase 6 |
| Q-07 | Loudness LUFS | À évaluer | Phase 5 |
| Q-08 | Boucle de montée en régime | Could | Après phase 5 |
| Q-09 | Presets « signature » | À définir | Phase 2 |
| Q-10 | Support Safari mobile | À tester | Phase 1 |

## 5. Contraintes légales et éthiques

- Ne pas réutiliser les WAV du repo de référence sans licence explicite.
- Ne pas nommer un preset « Ferrari 458 » si le son n'est pas officiel ; préférer
  « V8 flat-plane inspiration ».
- Mentionner que les marques citées appartiennent à leurs propriétaires.
- Avertir sur le volume et les risques auditifs.
- Respecter la vie privée : pas de tracking par défaut.

## 6. Sources consultées

| Source | Usage |
|---|---|
| GitHub API — arbre du repo `engine-audio` | Inventaire des fichiers et assets |
| Code source `AudioManager.ts`, `Engine.ts`, `Drivetrain.ts`, `Vehicle.ts`, `Simulator.ts`, `configurations.ts` | Analyse de l'approche |
| README du repo | Contexte et demo |
| MDN `OfflineAudioContext` | Confirmation du rendu hors ligne |
| README `lamejs` | Confirmation de l'API MP3 |
| GitHub `zhuker/lamejs` | Encodeur MP3 navigateur |

## 7. Documents liés

- [00-demande-initiale.md](00-demande-initiale.md)
- [01-specifications-fonctionnelles.md](01-specifications-fonctionnelles.md)
- [02-architecture-technique.md](02-architecture-technique.md)
- [03-synthese-sonore-moteur.md](03-synthese-sonore-moteur.md)
- [04-export-et-boucle-parfaite.md](04-export-et-boucle-parfaite.md)
- [05-plan-action.md](05-plan-action.md)
- [06-deploiement-et-serveur-local.md](06-deploiement-et-serveur-local.md)
- [07-analyse-engine-audio.md](07-analyse-engine-audio.md)
- [08-interface-et-charte.md](08-interface-et-charte.md)
- [10-backlog.md](10-backlog.md)
