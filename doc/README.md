# OS Engine Simulation — Documentation projet

> Configurateur de moteur thermique avec synthèse sonore procédurale en temps réel,
> export de boucles parfaites pour jeux vidéo, déployé sur GitHub Pages.

| | |
|---|---|
| **Dernière mise à jour** | 2026-11-30 |
| **Statut** | Phase 0 prête à déployer, prototype I4 intégré |
| **Dépôt** | <https://github.com/OlivierSud/OS-engine-simulation> |
| **Cible GitHub Pages** | <https://oliviersud.github.io/OS-engine-simulation/> |
| **Licence prévue** | MIT (à confirmer) |

## En une phrase

Une page web qui permet de configurer un moteur de voiture, d'entendre le son
correspondant en temps réel, de le tester au ralenti, au neutre et en passant les
vitesses, puis d'exporter une boucle de ralenti parfaitement bouclable en WAV
(et MP3), utilisable dans un jeu vidéo.

## Index de la documentation

| Fichier | Contenu | Statut |
|---|---|---|
| [00-demande-initiale.md](00-demande-initiale.md) | Demande brute, reformulation, exigences, décisions | Figé |
| [01-specifications-fonctionnelles.md](01-specifications-fonctionnelles.md) | User stories, exigences F/NF, écrans, critères d'acceptation | Validé |
| [02-architecture-technique.md](02-architecture-technique.md) | Stack, modules, flux de données, audio, ADR | Validé |
| [03-synthese-sonore-moteur.md](03-synthese-sonore-moteur.md) | Fonctionnement moteur, acoustique, architectures, échappements | Référence |
| [04-export-et-boucle-parfaite.md](04-export-et-boucle-parfaite.md) | WAV, MP3, `smpl`, calcul de boucle, tests | Validé |
| [05-plan-action.md](05-plan-action.md) | Phases 0 à 6, livrables, critères, risques | Validé |
| [06-deploiement-et-serveur-local.md](06-deploiement-et-serveur-local.md) | GitHub Actions, Pages, scripts locaux | Validé |
| [07-analyse-engine-audio.md](07-analyse-engine-audio.md) | Analyse du repo de référence `markeasting/engine-audio` | Figé |
| [08-interface-et-charte.md](08-interface-et-charte.md) | Écrans, wireframes, design tokens, i18n, accessibilité | Validé |
| [09-glossaire-et-references.md](09-glossaire-et-references.md) | Glossaire FR/EN, sources, questions ouvertes | Vivant |
| [10-backlog.md](10-backlog.md) | Backlog priorisé, estimations, statuts | Vivant |

## Décisions actées

| # | Sujet | Décision | Date |
|---|---|---|---|
| D-001 | Stack | Vite + TypeScript, sans framework UI | 2026-11-30 |
| D-002 | Son | Synthèse 100 % procédurale, aucun sample | 2026-11-30 |
| D-003 | Premier jalon | Socle déployé + prototype I4 jouable | 2026-11-30 |
| D-004 | Langue | Interface bilingue FR/EN | 2026-11-30 |
| D-005 | Export | WAV + MP3, WAV recommandé pour les boucles | 2026-11-30 |
| D-006 | Déploiement | GitHub Pages via GitHub Actions | 2026-11-30 |
| D-007 | Local | Scripts `.cmd` + serveur statique Node sans dépendance | 2026-11-30 |
| D-008 | Tests | Vitest pour la physique et les calculs de boucle | 2026-11-30 |

## Règles de tenue de la documentation

1. `00-demande-initiale.md` est **immuable** : il conserve la demande du client mot pour mot.
2. Toute nouvelle décision doit être ajoutée au tableau ci-dessus **et** dans le document concerné.
3. Les exigences portent des identifiants stables : `F-xx` (fonctionnel), `NF-xx` (non fonctionnel), `A-xx` (architecture), `T-xx` (test).
4. Un changement de périmètre se note dans `05-plan-action.md` et `10-backlog.md`, jamais uniquement dans le code.
5. Les documents `09` et `10` sont vivants ; les autres évoluent par décision explicite.

## Prochaine étape

1. Pousser sur `main`, activer **Settings → Pages → Source = GitHub Actions** et
   vérifier l'URL publique.
2. Valider le son à l'écoute sur un onglet visible, mesurer les FPS et calibrer le
   timbre.
3. Enchaîner sur la phase 2 (architectures) ou la phase 4 (transmission et
   vitesses) selon la priorité produit.
