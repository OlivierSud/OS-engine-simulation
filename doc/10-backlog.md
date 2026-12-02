# 10 — Backlog

## 1. Légende

| Champ | Valeurs |
|---|---|
| Priorité | `P0` indispensable, `P1` important, `P2` souhaitable, `P3` plus tard |
| Taille | `XS` < 1 h, `S` 1–3 h, `M` 0,5 j, `L` 1 j, `XL` > 1 j |
| Statut | `TODO`, `WIP`, `DONE`, `BLOCKED`, `DROPPED` |

## 2. Épics

| Épic | Objectif |
|---|---|
| `DOC` | Documentation et décisions |
| `INFRA` | Build, déploiement, local |
| `UI` | Interface, i18n, accessibilité |
| `PHY` | Physique moteur, transmission, véhicule |
| `DSP` | Synthèse audio, architectures, échappements |
| `EXP` | Export WAV/MP3, boucle |
| `QA` | Tests, performance, compatibilité |
| `FUT` | Évolutions hors v1 |

## 3. Sprint 0 — Documentation et socle

### DOC

| ID | Tâche | P | Taille | Statut |
|---|---|---|---|---|
| DOC-01 | Écrire la demande initiale et le cadrage | P0 | S | DONE |
| DOC-02 | Spécifications fonctionnelles | P0 | M | DONE |
| DOC-03 | Architecture technique | P0 | M | DONE |
| DOC-04 | Synthèse sonore moteur | P0 | L | DONE |
| DOC-05 | Export et boucle parfaite | P0 | M | DONE |
| DOC-06 | Plan d'action | P0 | M | DONE |
| DOC-07 | Déploiement et serveur local | P0 | M | DONE |
| DOC-08 | Analyse du repo de référence | P0 | M | DONE |
| DOC-09 | Interface et charte | P1 | M | DONE |
| DOC-10 | Glossaire et références | P1 | S | DONE |
| DOC-11 | Backlog | P1 | S | DONE |
| DOC-12 | Mettre à jour le README racine | P1 | XS | DONE |

### INFRA

| ID | Tâche | P | Taille | Statut |
|---|---|---|---|---|
| INFRA-01 | Créer `package.json` + scripts npm | P0 | XS | DONE |
| INFRA-02 | Créer `tsconfig.json` strict | P0 | XS | DONE |
| INFRA-03 | Créer `vite.config.ts` avec `BASE_PATH` | P0 | XS | DONE |
| INFRA-04 | Créer `index.html` + `src/main.ts` + `src/styles.css` | P0 | S | DONE |
| INFRA-05 | Créer `.gitignore` | P0 | XS | DONE |
| INFRA-06 | Créer `.github/workflows/deploy.yml` | P0 | S | DONE |
| INFRA-07 | Créer `Lancer-le-site.cmd` | P0 | XS | DONE |
| INFRA-08 | Créer `serve-local.cmd` | P1 | XS | DONE |
| INFRA-09 | Créer `tools/serve.mjs` | P1 | S | DONE |
| INFRA-10 | Générer `package-lock.json` | P0 | XS | DONE |
| INFRA-11 | Activer GitHub Pages (manuel) | P0 | XS | TODO |
| INFRA-12 | Vérifier le déploiement public | P0 | S | TODO |

## 4. Sprint 1 — Prototype I4

### DSP

| ID | Tâche | P | Taille | Statut |
|---|---|---|---|---|
| DSP-01 | Créer `public/worklets/engine-processor.js` | P0 | L | DONE |
| DSP-02 | Phase vilebrequin + impulsions par cylindre | P0 | M | DONE |
| DSP-03 | Enveloppes de pulse (fast/slow) | P0 | S | DONE |
| DSP-04 | Filtres biquad échappement | P0 | M | DONE |
| DSP-05 | Saturation et gain master | P0 | S | DONE |
| DSP-06 | Bruit d'admission | P1 | S | DONE |
| DSP-07 | Bruit mécanique | P1 | S | DONE |
| DSP-08 | Gate de rupteur | P0 | S | DONE |
| DSP-09 | Stéréo légère | P1 | XS | DONE |
| DSP-10 | Paramètres a-rate rpm/throttle/brightness | P0 | S | DONE |
| DSP-11 | Message de configuration | P0 | S | DONE |
| DSP-12 | Limiteur de sécurité | P0 | XS | DONE |

### PHY

| ID | Tâche | P | Taille | Statut |
|---|---|---|---|---|
| PHY-01 | `EnginePhysics` : état, start/stop | P0 | S | DONE |
| PHY-02 | Courbe de couple | P0 | S | DONE |
| PHY-03 | Frottements + pompage | P0 | S | DONE |
| PHY-04 | Régulateur de ralenti (feedforward + proportionnel) | P0 | M | DONE |
| PHY-05 | Rupteur avec coupure | P0 | S | DONE |
| PHY-06 | Démarreur | P1 | S | DONE |
| PHY-07 | Intégration à pas fixe | P0 | S | DONE |

### UI

| ID | Tâche | P | Taille | Statut |
|---|---|---|---|---|
| UI-01 | Structure HTML du dashboard | P0 | M | DONE |
| UI-02 | CSS design tokens + layout responsive | P0 | M | DONE |
| UI-03 | Compte-tours SVG | P0 | M | DONE |
| UI-04 | Aiguille + RPM numérique | P0 | S | DONE |
| UI-05 | Écran de démarrage | P0 | S | DONE |
| UI-06 | Pad de gaz souris/tactile | P0 | S | DONE |
| UI-07 | Clavier (Espace/W, Échap) | P1 | S | DONE |
| UI-08 | Bouton démarrer/couper | P0 | S | DONE |
| UI-09 | Sliders volume/brillance | P1 | S | DONE |
| UI-10 | i18n FR/EN | P0 | M | DONE |
| UI-11 | Sélecteurs architecture/échappement (I4/stock) | P1 | S | DONE |
| UI-12 | États visuels + voyant rupteur | P1 | S | DONE |
| UI-13 | Gestion d'erreur audio | P0 | S | DONE |

### QA

| ID | Tâche | P | Taille | Statut |
|---|---|---|---|---|
| QA-01 | Test manuel : démarrage, gaz, rupteur | P0 | S | DONE |
| QA-02 | Test manuel : changement de langue | P1 | XS | DONE |
| QA-03 | Vérifier absence de clic | P0 | S | TODO |
| QA-04 | Vérifier 60 fps | P1 | S | TODO |
| QA-05 | Vérifier build + typecheck | P0 | XS | DONE |
| QA-06 | Vérifier déploiement | P0 | XS | TODO |

## 5. Sprint 2 — Architectures

| ID | Tâche | P | Taille | Statut |
|---|---|---|---|---|
| DSP-20 | Modèle générique offsets/bancs | P0 | M | DONE |
| DSP-21 | I3 | P0 | S | DONE |
| DSP-22 | I6 | P0 | S | DONE |
| DSP-23 | V6 60° | P0 | S | DONE |
| DSP-24 | V6 90° odd-fire | P1 | M | DONE |
| DSP-25 | V8 cross-plane | P0 | M | DONE |
| DSP-26 | V8 flat-plane | P0 | M | DONE |
| DSP-27 | V10 | P0 | M | DONE |
| DSP-28 | V12 | P0 | M | DONE |
| DSP-29 | Boxer 4 | P0 | M | DONE |
| DSP-30 | Boxer 6 | P1 | M | DONE |
| DSP-31 | Rotatif 2 rotors | P1 | M | DONE |
| DSP-32 | Brap rotatif au ralenti | P1 | S | DONE |
| UI-20 | Sélecteur complet + fiches | P0 | M | DONE |
| UI-21 | Presets | P0 | M | DONE |
| QA-20 | Tests spectraux par architecture | P0 | M | DONE |

## 6. Sprint 3 — Échappements

| ID | Tâche | P | Taille | Statut |
|---|---|---|---|---|
| DSP-40 | Preset stock | P0 | S | DONE |
| DSP-41 | Preset sport | P0 | S | DONE |
| DSP-42 | Preset cat-back | P1 | S | DONE |
| DSP-43 | Preset ligne directe | P0 | S | DONE |
| DSP-44 | Preset course | P1 | S | DONE |
| DSP-45 | Turbo + spool + whistle | P0 | M | DONE |
| DSP-46 | Compresseur + whine | P1 | M | DONE |
| DSP-47 | Blow-off / stututu | P2 | M | DONE |
| DSP-48 | Collecteur égal/inégal | P1 | M | DONE |
| DSP-49 | X-pipe / H-pipe | P1 | S | DONE |
| DSP-50 | Pops / crackles | P1 | S | DONE |
| DSP-51 | Séparation échappement / induction | P0 | M | DONE |
| UI-30 | Sélecteur + descriptions | P0 | M | DONE |
| UI-31 | Curseurs par échappement / induction | P1 | S | DONE |
| QA-30 | Tests A/B + spectres | P0 | M | DONE |
| QA-31 | Validation stututu / brap à l'écoute | P1 | S | PARTIEL |

## 7. Sprint 4 — Transmission

| ID | Tâche | P | Taille | Statut |
|---|---|---|---|---|
| PHY-20 | `Drivetrain` rapports | P0 | M | DONE |
| PHY-21 | `Vehicle` masse/rayon | P0 | S | DONE |
| PHY-22 | Embrayage | P1 | M | DONE |
| PHY-23 | Passage de vitesse + délai | P0 | S | DONE |
| PHY-24 | Rev-match | P1 | S | DONE |
| PHY-25 | Charge en rapport | P0 | M | DONE |
| PHY-26 | Frein | P2 | S | DONE |
| UI-40 | Rapport + vitesse | P0 | S | DONE |
| UI-41 | Commandes vitesses | P0 | S | DONE |
| QA-40 | Cohérence régime/vitesse | P0 | S | DONE |

## 8. Sprint 5 — Export

| ID | Tâche | P | Taille | Statut |
|---|---|---|---|---|
| EXP-01 | Calcul C/L/N/RPM_eff | P0 | S | DONE |
| EXP-02 | Rendu OfflineAudioContext | P0 | M | DONE |
| EXP-03 | Crossfade de queue | P0 | S | DONE |
| EXP-04 | DC block | P0 | XS | DONE |
| EXP-05 | Normalisation | P0 | XS | DONE |
| EXP-06 | Dithering | P1 | XS | DONE |
| EXP-07 | `WavWriter` PCM 16/24 | P0 | M | DONE |
| EXP-08 | Chunk `smpl` | P0 | S | DONE |
| EXP-09 | Chunk `cue ` | P1 | XS | DONE |
| EXP-10 | `Mp3Writer` lamejs | P1 | M | DONE |
| EXP-11 | UI export | P0 | M | DONE |
| EXP-12 | Preview boucle | P0 | S | DONE |
| EXP-13 | Waveform | P1 | M | DONE |
| EXP-14 | Nommage + profil JSON complet (son + physique + véhicule) | P0 | S | DONE |
| QA-50 | Tests boucle 100× | P0 | M | DONE |
| QA-51 | Test `ffprobe` / Audacity | P0 | S | TODO |

## 9. Sprint 6 — Finitions

| ID | Tâche | P | Taille | Statut |
|---|---|---|---|---|
| UI-60 | Responsive final | P0 | M | TODO |
| UI-61 | Accessibilité | P1 | M | TODO |
| UI-62 | `prefers-reduced-motion` | P2 | XS | TODO |
| UI-63 | Aide / à propos | P1 | S | TODO |
| UI-64 | Footer version | P2 | XS | TODO |
| UI-65 | Partage URL | P2 | M | TODO |
| UI-66 | Presets sauvegardés | P2 | M | TODO |
| QA-60 | Playwright E2E | P1 | M | TODO |
| QA-61 | Tests Safari/Firefox | P0 | M | TODO |
| QA-62 | Audit performance | P1 | S | TODO |
| DOC-60 | Guide utilisateur | P1 | M | TODO |
| DOC-61 | Guide contributeur | P2 | S | TODO |

## 10. Futur

| ID | Tâche | P | Taille | Statut |
|---|---|---|---|---|
| FUT-01 | Export OGG/FLAC | P2 | M | TODO |
| FUT-02 | Export batch | P2 | M | TODO |
| FUT-03 | Loudness LUFS | P2 | S | TODO |
| FUT-04 | Boucle de montée en régime | P2 | M | TODO |
| FUT-05 | Gamepad | P3 | S | TODO |
| FUT-06 | Thèmes clair/sombre | P3 | M | TODO |
| FUT-07 | Visualisation spectrale | P3 | M | TODO |
| FUT-08 | Schéma moteur animé | P3 | L | TODO |
| FUT-09 | Mode multi-voix / trafic | P3 | XL | TODO |
| FUT-10 | Plugin VST | P3 | XL | TODO |

## 11. Définition of Ready

Une tâche est prête si :

- son objectif est clair ;
- son critère d'acceptation est écrit ;
- ses dépendances sont identifiées ;
- elle ne nécessite pas de décision ouverte.

## 12. Définition of Done

- Code écrit et typé.
- Build + typecheck verts.
- Test manuel ou automatisé effectué.
- Documentation mise à jour si le comportement change.
- Pas de régression sur les phases précédentes.
- Déployé et vérifié sur Pages (pour les jalons).

## 13. Prochain sprint

**Sprint 0 + 1** :

1. `INFRA-01` → `INFRA-12`.
2. `DSP-01` → `DSP-12`.
3. `PHY-01` → `PHY-07`.
4. `UI-01` → `UI-13`.
5. `QA-01` → `QA-06`.

Objectif : page publique + I4 jouable + compte-tours + FR/EN.
