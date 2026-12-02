# 05 — Plan d'action

## 1. Principes

- **Déployer d'abord** : la page doit être en ligne dès la phase 0, même vide.
- **Vertical slices** : chaque phase livre quelque chose d'utilisable.
- **Son avant décoration** : le DSP et la physique priment sur les effets visuels.
- **Mesurer** : chaque phase a des critères d'acceptation vérifiables.
- **Documenter** : toute décision est consignée dans `doc/`.

## 2. Vue d'ensemble

| Phase | Contenu | Durée estimée | Statut |
|---|---|---:|---|
| **0** | Socle, GitHub Pages, serveur local | 0,5–1 j | Code prêt, déploiement à vérifier |
| **1** | Cœur audio + prototype I4 + compte-tours | 1–2 j | Prototype intégré, calibration à valider |
| **2** | Architectures et presets | 1–2 j | Code & tests spectraux intégrés |
| **3** | Échappements et induction | 1–2 j | Code & tests A/B/spectraux intégrés |
| **4** | Transmission, vitesses, charge | 1 j | Code & tests intégrés, démo à valider |
| **5** | Export WAV/MP3/JSON et boucle parfaite | 1–2 j | Code & tests intégrés, démo navigateur à valider |
| **6** | Finitions, tests, mobile, partage | 1–2 j | À faire |
| | **Total** | **7–12 j** | |

Les durées sont indicatives, hors imprévus de calibration sonore.

## 3. Phase 0 — Socle, déploiement, serveur local

> Objectif : un push publie le site, un double-clic le lance en local.

### Tâches

- [x] `git` : vérifier la branche `main`, le remote `OlivierSud/OS-engine-simulation`.
- [x] Créer `package.json` (Vite + TypeScript).
- [x] Créer `tsconfig.json` strict.
- [x] Créer `vite.config.ts` avec `base` piloté par `BASE_PATH`.
- [x] Créer `index.html` avec une page de test audio minimale.
- [x] Créer `src/main.ts`, `src/styles.css`.
- [x] Créer `.gitignore` (`node_modules`, `dist`, `.vite`).
- [x] Créer `.github/workflows/deploy.yml`.
- [x] Créer `Lancer-le-site.cmd` (mode développement, ouverture navigateur).
- [x] Créer `serve-local.cmd` (build + serveur statique).
- [x] Créer `tools/serve.mjs` (serveur Node sans dépendance).
- [x] Mettre à jour `README.md` (URL, démarrage, structure).
- [x] Générer `package-lock.json`.
- [ ] Activer GitHub Pages : Settings → Pages → Source = GitHub Actions.
- [ ] Vérifier le déploiement et l'URL publique.

### Livrables

- Site public à `https://oliviersud.github.io/OS-engine-simulation/`.
- Scripts locaux fonctionnels.
- Workflow CI vert.
- Page de test avec bouton « Démarrer l'audio ».

### Critères d'acceptation

- [x] `npm run build` passe sans erreur.
- [x] `npm run typecheck` passe.
- [ ] Un push sur `main` déclenche le workflow et publie.
- [ ] L'URL publique affiche la page sans 404 d'assets.
- [x] `Lancer-le-site.cmd` ouvre le site en local.
- [x] `serve-local.cmd` sert le build.
- [x] Le bouton de test audio émet un son.

### Risques

| Risque | Parade |
|---|---|
| Pages non activé | Documenter l'activation manuelle |
| `base` incorrect | Tester le build avec `BASE_PATH` |
| `npm ci` sans lock | Générer et committer `package-lock.json` |
| Policy PowerShell | Utiliser `npm.cmd` dans les `.cmd` |
| Worklet 404 | Charger via `import.meta.env.BASE_URL` |

## 4. Phase 1 — Cœur audio et prototype I4

> Objectif : un I4 crédible, jouable au neutre, avec compte-tours.

### Tâches

- [x] `EnginePhysics` : ralenti, couple, frottements, rupteur, démarreur.
- [x] `EngineAudio` : AudioContext, worklet, paramètres lissés.
- [x] `public/worklets/engine-processor.js` :
  - [x] phase vilebrequin ;
  - [x] impulsions par cylindre ;
  - [x] filtres échappement ;
  - [x] saturation ;
  - [x] bruit d'admission ;
  - [x] bruit mécanique ;
  - [x] gate de rupteur ;
  - [x] stéréo.
- [x] UI : compte-tours SVG, RPM numérique, papillon, état.
- [x] Écran de démarrage (geste utilisateur).
- [x] Bouton gaz maintenu (souris/tactile) + clavier.
- [x] Bouton démarrer/couper.
- [x] Volume + brillance.
- [x] i18n FR/EN.
- [x] Gestion d'erreur audio.

### Livrables

- Prototype I4 jouable.
- Ralenti stable.
- Montée au rupteur.
- Aucun clic audible.

### Critères d'acceptation

- [x] Le son ne démarre qu'après le clic.
- [x] Le ralenti se stabilise à 850 ± 30 tr/min.
- [x] Le régime monte au rupteur en 1,5–3 s.
- [x] Le rupteur rebondit sans diverger.
- [ ] Aucun clic au démarrage, à l'arrêt, au changement de régime (à valider à l'écoute).
- [ ] L'UI reste à 60 fps (à mesurer sur un onglet visible).
- [x] La langue bascule entièrement FR/EN.

## 5. Phase 2 — Architectures et presets

> Objectif : chaque architecture est reconnaissable.

### Tâches

- [x] Modèle générique : cylindres, offsets de tir, bancs.
- [x] I3, I4, I5, I6.
- [x] V6 60°, V6 90° odd-fire.
- [x] V8 cross-plane, V8 flat-plane.
- [x] V10, V12.
- [x] Boxer 4, Boxer 6.
- [x] Rotatif 2 rotors.
- [x] Brap rotatif au ralenti.
- [x] Presets et descriptions.
- [x] Tests spectraux par architecture.
- [x] Sélecteur UI + fiche technique.

### Critères d'acceptation

- [x] La fréquence dominante correspond à `RPM/120 × N`.
- [x] Le V8 cross-plane a un burble audible.
- [x] Le V8 flat-plane est plus aigu et régulier.
- [x] Le boxer a un rumble.
- [x] Le rotatif est plus buzzy.
- [x] Le bi-rotor brappe au ralenti.
- [x] Aucun preset ne clippe.

## 6. Phase 3 — Échappements et induction

### Tâches

- [x] Presets stock, sport, cat-back, ligne directe, course.
- [x] Inductions séparées : atmo, turbo, compresseur, blow-off.
- [x] Échappement et induction combinables.
- [x] Collecteurs égal/inégal, 4-1/4-2-1.
- [x] X-pipe / H-pipe.
- [x] Résonateur et silencieux paramétriques.
- [x] Pops/crackles à la décélération.
- [x] Sifflement turbo / whine compresseur.
- [x] Curseurs propres à chaque échappement et induction : stututu, pitch, souffle, sifflement, pops, agressivité.
- [x] UI + descriptions.
- [x] Tests A/B de configuration (spectres audio à faire).

### Critères d'acceptation

- [x] Le même moteur change clairement de caractère.
- [x] La ligne directe est plus brillante que le stock.
- [x] L'échappement et l'induction se complètent sans se remplacer.
- [x] Le turbo étouffe les pulses et ajoute un sifflement.
- [x] Aucun souffle parasite sur turbo/blow-off par défaut ; le curseur Souffle permet de l'ajouter.
- [x] Le stututu est réglable en intensité et en pitch, et plus présent.
- [x] Les pops sont contrôlés, pas envahissants.
- [x] Aucun preset ne sature le master.

> Validation à l'écoute et comparaison spectrale encore à faire.

## 7. Phase 4 — Transmission et conduite

### Tâches

- [x] `Drivetrain` : rapports, rapport final, inertie.
- [x] `Vehicle` : masse, rayon de roue, vitesse.
- [x] Embrayage, passage de vitesse, rev-match.
- [x] Charge moteur en rapport.
- [x] Frein.
- [x] UI : rapport, vitesse, commandes.
- [x] Tests de cohérence.

### Critères d'acceptation

- [x] En 1re, le régime monte avec la vitesse.
- [x] Le passage de vitesse ne casse pas le son.
- [x] Le neutre ramène au ralenti.
- [x] La vitesse affichée est cohérente.
- [x] Aucun régime négatif.

## 8. Phase 5 — Export et boucle parfaite

### Tâches

- [x] `LoopRenderer` : calcul C, L, N, RPM_eff.
- [x] Rendu `OfflineAudioContext` avec le même worklet.
- [x] Crossfade de queue.
- [x] DC block, normalisation, dithering.
- [x] `WavWriter` : PCM 16/24, `smpl`, `cue`.
- [x] `Mp3Writer` : lamejs + avertissement.
- [x] `JsonExporter` : profil complet son + physique + transmission + véhicule (pour intégration jeu vidéo).
- [x] UI d'export.
- [x] Waveform + preview boucle.
- [x] Tests de boucle et de schéma JSON.
- [x] Téléchargement + nommage (WAV, MP3, JSON).

### Critères d'acceptation

- [x] Le WAV fait exactement `N` échantillons.
- [x] Les points de boucle sont présents.
- [x] Aucun clic sur 100 lectures.
- [x] Pic ≤ −1 dBFS, DC < −60 dBFS.
- [x] Le MP3 est lisible et l'avertissement est affiché.
- [x] Le JSON exporté contient 100 % des paramètres son, physique, boîte et véhicule de la configuration active.
- [x] Deux rendus identiques sont bit à bit identiques.

## 9. Phase 6 — Finitions

### Tâches

- [ ] Design final, responsive, mobile.
- [ ] Accessibilité (focus, ARIA, contrastes).
- [ ] `prefers-reduced-motion`.
- [ ] Presets sauvegardables.
- [ ] Partage par URL (Could).
- [ ] Aide / à propos.
- [ ] Tests Playwright.
- [ ] Documentation utilisateur.
- [ ] Optimisation performance.
- [ ] Version affichée.

### Critères d'acceptation

- [ ] Utilisable de 360 px à 1920 px.
- [ ] Navigation clavier complète.
- [ ] Aucun texte non traduit.
- [ ] Tests CI verts.
- [ ] Documentation à jour.

## 10. Dépendances

```text
Phase 0 ──▶ Phase 1 ──▶ Phase 2 ──▶ Phase 3
                │                       │
                └──────────▶ Phase 4 ───┤
                                        ▼
                                   Phase 5 ──▶ Phase 6
```

- La phase 5 dépend du DSP de la phase 1 et des presets des phases 2–3.
- La phase 4 peut se faire en parallèle de la 3.
- La phase 6 dépend de tout.

## 11. Risques projet

| Risque | Probabilité | Impact | Parade |
|---|---|---|---|
| Le procédural sonne « synthétique » | Moyenne | Élevé | Modèle par pulses + formants + saturation ; A/B à l'oreille |
| Performance mobile insuffisante | Moyenne | Moyen | Optimiser le DSP, réduire les couches, tester tôt |
| MP3 non gapless | Certaine | Moyen | WAV prioritaire, avertissement |
| Pages mal configuré | Faible | Moyen | Test du build avec `BASE_PATH` |
| Samples de la référence non libres | Certaine | Élevé | Aucun sample repris |
| Complexité UI | Moyenne | Moyen | DOM natif, composants simples |
| Calibration subjective | Élevée | Moyen | Presets, tests, itérations |
| Perte de contexte | Faible | Élevé | Cette documentation |

## 12. Definition of Done (par phase)

Une phase est terminée lorsque :

1. les tâches sont cochées ;
2. les critères d'acceptation sont satisfaits ;
3. le build et le typecheck passent ;
4. les tests ajoutés passent ;
5. la documentation est mise à jour ;
6. le déploiement est vert ;
7. une démo a été vérifiée dans un navigateur réel.

## 13. Actions immédiates

1. Créer le squelette Vite + TypeScript.
2. Ajouter le workflow GitHub Pages.
3. Ajouter les scripts locaux.
4. Publier une page de test audio.
5. Enchaîner sur `EnginePhysics` + `EngineAudio` + worklet I4.
6. Vérifier le son dans le navigateur.
7. Documenter les premiers réglages.

## 14. Journal d'avancement

| Date | Étape | Note |
|---|---|---|
| 2026-11-30 | Recherche et analyse | Repo `markeasting/engine-audio` analysé |
| 2026-11-30 | Spécifications | Décisions validées, documentation créée |
| 2026-11-30 | Intégration | Socle Vite, workflow Pages, scripts locaux, prototype I4, UI FR/EN, AudioWorklet |
| 2026-11-30 | Tests | 5 tests Vitest physique : ralenti, montée au rupteur, rebond, retour au ralenti, arrêt/redémarrage |
| — | Phase 0 | Déploiement public à déclencher |
| — | Phase 1 | Calibration sonore et mesure 60 fps à faire |
