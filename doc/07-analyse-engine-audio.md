# 07 — Analyse du dépôt `markeasting/engine-audio`

> Source : <https://github.com/markeasting/engine-audio>  
> Demo : <https://markeasting.github.io/engine/>  
> Analyse effectuée le 2026-11-30.

## 1. Faits

| | |
|---|---|
| Étoiles | ~191 |
| Forks | ~27 |
| Commits | ~47 |
| Licence code | MIT |
| Stack | React 19, Vite 4, TypeScript 5, `dat.gui` |
| Demo | GitHub Pages |
| Assets | ~40 Mo de WAV |
| Tests | Aucun |

## 2. Structure du dépôt

```text
engine-audio/
├─ public/audio/
│  ├─ 458/                 # samples Ferrari 458
│  ├─ procar/              # samples voiture de course
│  ├─ BAC_Mono_*.wav       # samples BAC Mono
│  ├─ trany_power_high.wav
│  ├─ tw_off*.wav
│  └─ limiter.wav
├─ src/
│  ├─ App.tsx
│  ├─ AudioManager.ts
│  ├─ Drivetrain.ts
│  ├─ Engine.ts
│  ├─ Vehicle.ts
│  ├─ configurations.ts
│  ├─ components/
│  │  ├─ ConfigSelect.tsx
│  │  ├─ ControlsPanel.tsx
│  │  ├─ Dashboard.tsx
│  │  ├─ GithubCorner.tsx
│  │  ├─ PedalsIndicator.tsx
│  │  ├─ StartScreen.tsx
│  │  ├─ Tachometer.tsx
│  │  └─ ValueBox.tsx
│  ├─ sim/Simulator.ts
│  ├─ util/
│  └─ styles.css
├─ index.html
├─ package.json
└─ vite.config.js
```

## 3. Principe audio

### 3.1 Samples

Chaque configuration fournit plusieurs boucles WAV :

| Clé | Rôle |
|---|---|
| `on_low` | Moteur en charge, bas régime |
| `on_high` | Moteur en charge, haut régime |
| `off_low` | Moteur en roue libre, bas régime |
| `off_high` | Moteur en roue libre, haut régime |
| `limiter` | Rupteur |
| `tranny_on` | Transmission en charge |
| `tranny_off` | Transmission en roue libre |

Les samples sont lus **simultanément**, en boucle, avec un gain initial à 0.

### 3.2 Crossfade

`AudioManager.crossFade(value, start, end)` fait un fondu equal-power :

```ts
const x = clamp((value - start) / (end - start), 0, 1);
const gain1 = Math.cos((1 - x) * 0.5 * Math.PI);
const gain2 = Math.cos(x * 0.5 * Math.PI);
```

Utilisation :

- `rpm` entre 3 000 et 6 500 tr/min : `high` / `low` ;
- `throttle` entre 0 et 1 : `on` / `off` ;
- `limiter` : gain supplémentaire selon le régime.

### 3.3 Hauteur

Le pitch est ajusté par `detune` :

```ts
samples[key].audio.detune.value =
  (this.rpm - sampleRPM) * 0.2; // cents
```

À 1 000 tr/min d'écart, cela fait 200 cents, soit 2 demi-tons. Au-delà, les
formants se déforment (effet « chipmunk »).

### 3.4 Traitement

```text
AudioBufferSourceNode (loop)
  → GainNode (crossfade)
  → GainNode master
  → destination
```

Pas de filtre, pas de saturation, pas de compression : le timbre vient
entièrement des enregistrements.

## 4. Physique

### 4.1 `Engine`

- Ralenti 1 000 tr/min par défaut.
- Inertie 1,0 kg·m².
- Couple 400 Nm, frein moteur 200 Nm.
- Courbe de couple simplifiée :

```text
torque = throttle^1.2 × 400 − (1 − throttle)^1.2 × 200 + idleTorque
```

- Rupteur : coupure temporisée, réintroduction progressive du throttle.
- Régulateur de ralenti proportionnel.
- Intégration :

```text
dAlpha = torque / I
omega += dAlpha × dt
theta += omega × dt
```

- RPM :

```ts
this.rpm = (60 * this.omega) / 2 * Math.PI;
```

**Observation** : la formule correcte est `omega × 60 / (2π)`. Ici, l'opérateur
`/ 2 * Math.PI` donne `(60 × omega / 2) × π`, soit environ **π² fois trop grand**.
Le modèle reste cohérent en interne (les seuils sont comparés à ce RPM), mais les
valeurs affichées ne sont pas des tr/min physiques exacts.

### 4.2 `Drivetrain`

- Rapports : `[3.4, 2.36, 1.85, 1.47, 1.24, 1.07]`.
- Rapport final : 3.44.
- Inertie : 0.15 kg·m².
- Amortissement : 12.
- Temps de passage : 50 ms.
- `changeGear` passe par le neutre puis engage le rapport via `setTimeout`.
- `downShift` déclenche un rev-match (`throttle = 0.8`).

**Observation** : `setTimeout` utilise le temps réel, pas le temps de simulation.
Cela peut produire des incohérences si l'onglet est throttlé.

### 4.3 `Vehicle`

- Masse 500 kg.
- Rayon de roue 0,25 m.
- 20 sous-pas par frame.
- Inertie ramenée par le rapport de boîte.
- `getVelocityKmh` dérive la vitesse du RPM et du rapport.
- `getLoadInertia` calcule l'inertie véhicule + roues + transmission.

### 4.4 `Simulator`

- Boucle `requestAnimationFrame`.
- Entrées clavier : `W` = gaz, `S` = frein, flèches / chiffres = vitesses.
- `dat.gui` en développement.
- Snapshot pour React via `useSyncExternalStore`.
- Suspension audio quand l'onglet est caché.

## 5. UI

- Écran de démarrage (`StartScreen`).
- Tableau de bord (`Dashboard`) : compte-tours, pédales, rapport.
- `Tachometer` : SVG.
- `ControlsPanel` : gaz, frein, vitesses.
- `ConfigSelect` : BAC Mono, Ferrari 458, Procar.
- `PedalsIndicator` : tactile.
- `GithubCorner`.
- CSS sombre, style « supercar ».

## 6. Points forts

1. **Réalisme** : les enregistrements réels sonnent juste.
2. **Simplicité** : 4 couches + crossfade + detune, facile à comprendre.
3. **Séparation claire** : audio / moteur / transmission / véhicule / UI.
4. **Physique crédible** pour une démo : sous-pas, inertie, charge.
5. **UI soignée** et tactile.
6. **Code MIT**, réutilisable avec attribution.
7. **Déploiement Pages** simple.

## 7. Limites par rapport à notre projet

| Limite | Conséquence pour nous |
|---|---|
| 3 voitures figées | Pas de configurateur d'architecture |
| Samples pré-enregistrés | Impossible de générer une architecture non enregistrée |
| ~40 Mo d'assets | Chargement lourd, mobile défavorisé |
| Licence audio incertaine | Ne pas réutiliser les WAV |
| Pas d'échappement paramétrable | Il faut un modèle de filtres/résonances |
| Pas d'export | Il faut OfflineAudioContext + WAV/MP3 |
| Boucle non garantie | Il faut un calcul de boucle + points `smpl` |
| `detune` seul | Déforme les formants ; il faut une synthèse par pulses |
| Pas de tests | Il faut des tests de non-régression |
| RPM approximatif | Il faut des unités SI correctes |
| `setTimeout` | Il faut un temps de simulation |
| Pas de limiteur master | Risque de clipping |

## 8. Ce que nous reprenons

| Élément | Reprise |
|---|---|
| Séparation `Engine` / `Drivetrain` / `Vehicle` | Oui, réécrite et typée |
| Idée de crossfade | Oui, mais entre **couches procédurales** |
| Sous-pas physiques | Oui |
| Inertie ramenée | Oui, en phase 4 |
| Compte-tours SVG | Inspiration, code original |
| Écran de démarrage | Inspiration, code original |
| Pédales tactiles | Inspiration, code original |

## 9. Ce que nous ne reprenons pas

- Les fichiers WAV.
- Les configurations figées.
- Le pitch-shift par `detune` comme mécanisme principal.
- La formule de RPM erronée.
- `setTimeout` pour les changements de rapport.
- L'absence d'export.
- L'absence de tests.

## 10. Licence

- Le **code** est sous MIT : réutilisation autorisée avec conservation du copyright.
- Les **fichiers audio** n'ont pas de licence explicite dans le dépôt. Ils semblent
  provenir d'enregistrements de jeux ou de vidéos. **Nous ne les redistribuons pas.**
- Notre projet sera **original** et, sauf décision contraire, publié sous MIT.
- Si un extrait de code est repris, ajouter une attribution dans `NOTICE` ou dans
  l'en-tête du fichier.

## 11. Leçons pour notre architecture

1. Le crossfade est une bonne idée, mais il faut le faire sur des **paramètres**
   (ordres, filtres) et non sur des fichiers.
2. La physique doit rester simple mais **dimensionnellement correcte**.
3. Le DSP doit tourner sur le **thread audio** (AudioWorklet), pas dans la boucle UI.
4. L'export doit réutiliser **le même DSP** que l'écoute.
5. La boucle parfaite se prépare **dès la conception** (durée entière, phase).
6. Les assets doivent rester légers : pas de WAV de 14 Mo.
7. Les tests de boucle et de clipping doivent être automatisés.

## 12. Tableau comparatif

| Critère | `engine-audio` | Notre projet |
|---|---|---|
| Source du son | Samples | Synthèse procédurale |
| Configurateur | 3 voitures | Architectures + paramètres |
| Échappements | Non | Oui, multiples |
| Poids audio | ~40 Mo | ~0 |
| Export | Non | WAV + MP3 |
| Boucle parfaite | Non garantie | Calculée + `smpl` |
| Licence audio | Incertaine | Originale |
| Physique | Démo | Simplifiée mais correcte |
| Tests | Aucun | Unitaires + E2E |
| Déploiement | Pages | Pages + local |
| UI | React | DOM natif |
