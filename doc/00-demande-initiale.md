# 00 — Demande initiale et cadrage

> Ce document est **figé**. Il conserve la demande du client mot pour mot, puis la
> reformule en exigences traçables. Toute évolution se fait dans les autres documents.

## 1. Demande brute (verbatim)

> Se projet sera une page internet ébergé sur git hub action. Le but de la page est de pouvoir configurer un moteur de voiture , et de généré le son quil peut produire. Il faudra également une fonction pour enregistrer le son au format wave ou mp3 en idle. le son ainsi généré devra boucler parfaitement pour être réutiliser dans d'autre application tel que des jeu vidéo. Il faudra également un comptetour et la possibiliter d'accélérer au neutre et de passser des vitesse pour tester si les régalge corresponde a se que l'on veux obtenir. Tu devra te renseigner sur le fonctionnement d'un moteur pour bien reproduire les différent bruit des differente architecture. Il faudra également avoir le choix entre plusieur système d'échapement se qui modifiera le son. Avant de coder tu va faire une recherche sur internet sur le projet github :https://github.com/markeasting/engine-audio, et tu va également analsyer se repo pour voir se qui existe et comment nous allons le traiter. Tu me proposera un plan d'action et nous choisir comment avancer. En premier dans ton plan d'action il faudra prévoir le déploiement sur github page. Il faut également créé un petit fichierexectuable permetant de lancer un serveur local pour faire tourner la page en local pour pouvoir traviller sans pousser chaque changement pour le tester.

### Demande complémentaire (verbatim)

> ecrit toute ma demande les spec du projet et tout se qu'il faut pour ne rien perdre dans un odssier doc.

## 2. Reformulation

Créer une **application web statique** qui :

1. permet de **configurer un moteur de voiture** (architecture, cylindrée, régime,
   allumage, etc.) ;
2. **génère et joue en temps réel** le son correspondant ;
3. propose un **compte-tours** et un comportement crédible (ralenti, montée en
   régime au neutre, rupteur) ;
4. permet de **passer les vitesses** pour tester la configuration en charge ;
5. propose plusieurs **systèmes d'échappement** qui modifient le timbre ;
6. permet d'**enregistrer le son au ralenti** en **WAV ou MP3** ;
7. garantit que le son exporté **boucle parfaitement**, pour être réutilisé dans
   des jeux vidéo ou d'autres applications ;
8. est **déployée sur GitHub Pages via GitHub Actions** ;
9. peut être lancée **en local** via un petit exécutable, sans pousser à chaque
   changement ;
10. s'appuie sur une **recherche préalable** du fonctionnement d'un moteur et sur
    l'**analyse du dépôt** <https://github.com/markeasting/engine-audio>.

## 3. Exigences explicites

| ID | Exigence | Priorité |
|---|---|---|
| R-01 | Page web hébergée sur GitHub Pages, déployée par GitHub Actions | Must |
| R-02 | Configurateur de moteur de voiture | Must |
| R-03 | Génération et lecture du son produit par le moteur | Must |
| R-04 | Enregistrement du son au ralenti en WAV ou MP3 | Must |
| R-05 | Boucle parfaite du son exporté | Must |
| R-06 | Compte-tours visuel | Must |
| R-07 | Accélération au neutre | Must |
| R-08 | Passage de vitesses | Must |
| R-09 | Reproduction des bruits des différentes architectures moteur | Must |
| R-10 | Choix entre plusieurs systèmes d'échappement | Must |
| R-11 | Recherche sur le fonctionnement d'un moteur | Must |
| R-12 | Analyse du dépôt `markeasting/engine-audio` | Must |
| R-13 | Plan d'action proposé et validé avant codage | Must |
| R-14 | Petit exécutable de serveur local pour travailler hors ligne | Must |
| R-15 | Interface bilingue FR/EN | Should (décidé) |
| R-16 | Export WAV **et** MP3 | Should (décidé) |
| R-17 | Synthèse 100 % procédurale, sans sample | Should (décidé) |

## 4. Exigences implicites déduites

| ID | Exigence implicite | Justification |
|---|---|---|
| I-01 | Le son doit démarrer après une action utilisateur | Politique d'autoplay des navigateurs |
| I-02 | L'interface doit rester fluide pendant la synthèse | 60 fps et audio sans glitch |
| I-03 | Le site doit fonctionner sans backend | GitHub Pages est statique |
| I-04 | Les assets doivent être légers | GitHub Pages, chargement mobile |
| I-05 | Les réglages doivent être compréhensibles par un non-ingénieur | Public jeu vidéo / curieux |
| I-06 | Le son exporté doit être normalisé et sans DC | Utilisable directement en jeu |
| I-07 | Le format WAV doit contenir des points de boucle | Intégration Unity/Unreal/Godot/Wwise/FMOD |
| I-08 | Le MP3 doit être signalé comme non gapless | Limite technique de l'encodeur |
| I-09 | Le projet doit être documenté et reprenable | Demande explicite de ne rien perdre |
| I-10 | Le code doit être original ou compatible licence | Le repo de référence est MIT, ses samples ne le sont pas forcément |

## 5. Contraintes

- **Hébergement** : GitHub Pages, site statique, pas de serveur applicatif.
- **Déploiement** : GitHub Actions à chaque push sur `main`.
- **Chemin public** : `/OS-engine-simulation/` (site de projet).
- **Local** : Windows en priorité (scripts `.cmd`), Node.js installé.
- **Navigateur** : Chrome/Edge/Firefox/Safari récents, Web Audio + AudioWorklet.
- **Audio** : pas de samples propriétaires ; synthèse procédurale.
- **Performance** : synthèse temps réel sur un laptop standard, mobile visé.
- **Licence** : code original, inspiration conceptuelle du repo MIT avec attribution.

## 6. Décisions prises le 2026-11-30

| Sujet | Décision | Conséquence |
|---|---|---|
| Stack | Vite + TypeScript, sans framework | Léger, rapide, adapté à l'AudioWorklet |
| Synthèse | 100 % procédurale | Aucun sample, paramétrable, export maîtrisé |
| Premier jalon | Socle + prototype I4 | Valeur visible rapidement, base extensible |
| Langue | Bilingue FR/EN | Dictionnaire i18n, sélecteur persistant |
| Export | WAV + MP3 | WAV pour les boucles, MP3 pour l'écoute |
| Déploiement | GitHub Actions → Pages | Workflow versionné |
| Local | Scripts `.cmd` + serveur Node | Double-clic, pas de push nécessaire |

### 6.1 Réponses aux questions de cadrage (2026-11-30)

| Question | Réponse retenue |
|---|---|
| Quelle stack technique ? | **Vite + TypeScript** (recommandé) |
| Quelle approche de synthèse ? | **100 % procédural** (recommandé) |
| Que doit contenir le premier jet ? | **Socle déployé + prototype I4** (recommandé) |
| Quelle langue pour l'interface ? | **Bilingue FR/EN** |
| Quels formats d'export ? | **WAV + MP3** (recommandé) |

Ces réponses sont la source de vérité pour le périmètre initial. Toute remise en
cause doit être consignée ici et dans le journal de décisions du `README`.

## 7. Points ouverts

| # | Question | Impact | Décision attendue |
|---|---|---|---|
| Q-01 | Licence finale du code (MIT ?) | Juridique / partage | Avant publication |
| Q-02 | Nom commercial / branding | UI, URL | Avant phase 6 |
| Q-03 | Faut-il un mode « partage de configuration par URL » ? | UX | Phase 6 (Could) |
| Q-04 | Faut-il exporter en OGG/FLAC en plus ? | Format | Après phase 5 |
| Q-05 | Faut-il un mode « batch export » de plusieurs boucles ? | UX | Après phase 5 |
| Q-06 | Faut-il supporter le gamepad ? | UX | Phase 6 (Could) |

## 8. Définition de « projet terminé »

Le projet est considéré terminé lorsque :

- la page est accessible publiquement sur GitHub Pages ;
- un utilisateur peut choisir une architecture et un échappement, démarrer le
  moteur, accélérer au neutre, passer les vitesses, et voir le compte-tours ;
- le son est stable, sans clic, sans coupure, et réagit au throttle ;
- l'export d'une boucle de ralenti produit un WAV dont la durée est exacte, dont
  les points de boucle sont renseignés, et dont la lecture en boucle ne produit
  aucun clic ;
- l'export MP3 fonctionne et affiche l'avertissement gapless ;
- le lancement local se fait par un double-clic ;
- la documentation permet à un tiers de reprendre le projet sans contexte oral.
