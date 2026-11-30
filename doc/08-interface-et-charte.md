# 08 — Interface et charte

## 1. Principes

- **Instrument de bord** : l'utilisateur doit se sentir devant un compte-tours.
- **Sombre, technique, lisible** : contraste élevé, accents orange/rouge.
- **Le son d'abord** : l'écran de démarrage explique le geste audio.
- **Bilingue** : aucun texte codé en dur.
- **Tactile** : les commandes principales sont utilisables au doigt.
- **Sobre** : pas d'animation gratuite, pas de surcharge.

## 2. Wireframe — tableau de bord

```text
┌──────────────────────────────────────────────────────────────────────────┐
│ OS ENGINE LAB                          [FR|EN]              GitHub ↗    │
│ Synthèse moteur procédurale                                              │
├───────────────────┬──────────────────────────────────┬───────────────────┤
│ MOTEUR            │                                  │ SON               │
│                   │        ╭────────────────╮        │                   │
│ Architecture      │      ╱   6   7   8      ╲      │ Volume  ─────●──  │
│ [ I4 2.0L      ▾] │     │  ╱               ╲     │ │ Brillance ──●───  │
│                   │     │ 4        ●        9    │ │                   │
│ Cylindrée  2.0 L  │     │  ╲      ███       ╱     │ │ [ Démarrer ]      │
│ Ralenti    850    │     │ 2      ███        10   │ │                   │
│ Rupteur   6800    │      ╲   0   1   2   3    ╱      │ │ 100 % procédural  │
│                   │        ╰────────────────╯        │ │ aucun sample      │
│ Échappement       │              1 240              │ │                   │
│ [ Stock        ▾] │              TR/MIN             │ │ Raccourcis        │
│                   │  N   Papillon ███████░░  78 %   │ │ Espace/W : gaz    │
│ Note prototype    │  État : En marche               │ │ ↑/↓ : vitesses    │
│                   │  [ MAINTENIR POUR ACCÉLÉRER ]   │ │                   │
├───────────────────┴──────────────────────────────────┴───────────────────┤
│ 100 % procédural · aucun sample · v0.1 · Dépôt                            │
└──────────────────────────────────────────────────────────────────────────┘
```

## 3. Écrans

### 3.1 Écran de démarrage (overlay)

```text
┌────────────────────────────────────────────┐
│                                            │
│              OS ENGINE LAB                 │
│                                            │
│        Configurez. Accélérez. Écoutez.     │
│                                            │
│   Un moteur 4 cylindres synthétisé en      │
│   temps réel, sans aucun sample.           │
│                                            │
│        [ DÉMARRER LE MOTEUR ]              │
│                                            │
│   Casque recommandé · audio après un clic  │
│                                            │
└────────────────────────────────────────────┘
```

- Fond flouté sur le tableau de bord.
- Un seul bouton d'action.
- Message d'erreur si l'audio échoue.
- Se ferme après initialisation réussie.

### 3.2 Tableau de bord

Trois colonnes desktop, une colonne mobile.

**Colonne gauche — Moteur**

- Sélecteur d'architecture.
- Fiche technique : cylindrée, cylindres, ralenti, rupteur.
- Sélecteur d'échappement.
- Note « prototype ».

**Colonne centrale — Instrument**

- Compte-tours SVG.
- RPM numérique.
- Rapport, papillon, état.
- Bouton gaz maintenu.
- Bouton démarrer/couper.
- Voyant rupteur.

**Colonne droite — Son**

- Volume.
- Brillance.
- Aide / raccourcis.
- Mention procédurale.

### 3.3 Panneau export (phase 5)

Panneau latéral ou modale, avec formulaire et preview. Voir
[04-export-et-boucle-parfaite.md](04-export-et-boucle-parfaite.md).

### 3.4 Aide / à propos

- Comment ça marche.
- Architectures.
- Limites.
- Licence et crédits.

## 4. Composants

| Composant | Rôle | États |
|---|---|---|
| `BootOverlay` | Démarrage audio | hidden, loading, error |
| `Gauge` | Compte-tours | normal, redline, off |
| `DigitalRpm` | Valeur numérique | normal, limiter |
| `ThrottlePad` | Gaz maintenu | idle, pressed, disabled |
| `PowerButton` | Démarrer/couper | off, starting, running, stopping |
| `EngineSelect` | Architecture | enabled, disabled |
| `ExhaustSelect` | Échappement | enabled, disabled |
| `SpecGrid` | Fiche technique | — |
| `RangeControl` | Volume/brillance | normal, disabled |
| `LanguageSwitch` | FR/EN | actif |
| `StateBadge` | État moteur | off, starting, running, stopping, limiter |
| `Toast` | Erreur/info | success, error |
| `Waveform` | Preview export | empty, ready |

## 5. Design tokens

### 5.1 Couleurs

| Token | Valeur | Usage |
|---|---|---|
| `--bg` | `#07090c` | Fond |
| `--bg-elevated` | `#0d1117` | Panneaux |
| `--bg-elevated-2` | `#11161d` | Cartes internes |
| `--line` | `rgba(255,255,255,0.08)` | Bordures |
| `--text` | `#e8eef6` | Texte principal |
| `--muted` | `#8b97a8` | Texte secondaire |
| `--accent` | `#ff6b2c` | Accent principal |
| `--accent-2` | `#ffb347` | Accent chaud |
| `--danger` | `#ff3b30` | Rupteur / erreur |
| `--ok` | `#39d98a` | Marche / succès |
| `--info` | `#4cc9f0` | Info |

### 5.2 Typographie

| Usage | Police | Taille |
|---|---|---|
| Titres | system-ui / Inter | 18–28 px |
| Corps | system-ui | 14–16 px |
| Valeurs | monospace | 28–64 px |
| Labels | system-ui, uppercase | 11–12 px, letter-spacing 0.08em |

### 5.3 Espacement

Échelle : 4, 8, 12, 16, 20, 24, 32, 40, 48 px.

### 5.4 Rayons et ombres

- Rayon panneau : 18 px.
- Rayon contrôle : 10 px.
- Ombre panneau : `0 20px 60px rgba(0,0,0,0.35)`.
- Glow accent : `0 0 24px rgba(255,107,44,0.25)`.

## 6. Compte-tours

- SVG `viewBox="0 0 400 320"`.
- Centre `(200, 190)`, rayon `148`.
- Angle de départ `-120°`, angle de fin `+120°` (240° de balayage).
- Graduations tous les 500 tr/min, labels tous les 1 000.
- Zone rouge à partir du rupteur.
- Aiguille orange avec glow.
- Valeur numérique sous le cadran.
- Transition fluide, sans oscillation.
- En mode réduit : pas de glow animé.

## 7. Interractions

### 7.1 Souris / tactile

- Maintenir le pad = gaz à 100 %.
- Relâcher = retour au ralenti.
- `pointerdown` capture le pointeur ; `pointerup`, `pointercancel`, `pointerleave`
  relâchent.
- Les sliders sont natifs, accessibles.
- Les sélecteurs sont natifs.

### 7.2 Clavier

| Touche | Action |
|---|---|
| `Espace` | Gaz (maintenu) |
| `W` / `↑` | Gaz (maintenu) |
| `S` / `↓` | Frein (phase 4) |
| `Maj` + `↑` / `↓` | Vitesse supérieure/inférieure (phase 4) |
| `Échap` | Couper le moteur |
| `L` | Basculer la langue |

Éviter le conflit avec le défilement : `preventDefault` sur les touches utilisées.

### 7.3 Changement de langue

- Boutons `FR` / `EN`.
- Mise à jour immédiate de tous les `[data-i18n]`.
- Persistance `localStorage` (`os-engine:lang`).
- `document.documentElement.lang` mis à jour.

## 8. i18n

### 8.1 Structure

```ts
type Lang = 'fr' | 'en';

const messages: Record<Lang, Record<string, string>> = {
  fr: {
    appTitle: 'OS Engine Lab',
    tagline: 'Synthèse moteur procédurale',
    startEngine: 'Démarrer le moteur',
    // ...
  },
  en: {
    appTitle: 'OS Engine Lab',
    tagline: 'Procedural engine synthesis',
    startEngine: 'Start the engine',
    // ...
  },
};
```

### 8.2 Règles

- Aucun texte visible en dur dans le HTML final.
- Les libellés dynamiques (état, erreurs) passent par `t(key)`.
- Les unités sont traduites (`tr/min` / `rpm`).
- Les nombres sont formatés selon la langue (`6 800` / `6,800`).
- Les textes d'aide et les messages d'erreur sont traduits.

### 8.3 Clés principales

| Clé | FR | EN |
|---|---|---|
| `tagline` | Synthèse moteur procédurale | Procedural engine synthesis |
| `engine` | Moteur | Engine |
| `architecture` | Architecture | Architecture |
| `displacement` | Cylindrée | Displacement |
| `idle` | Ralenti | Idle |
| `limiter` | Rupteur | Limiter |
| `exhaust` | Échappement | Exhaust |
| `sound` | Son | Sound |
| `volume` | Volume | Volume |
| `brightness` | Brillance | Brightness |
| `gear` | Rapport | Gear |
| `throttle` | Papillon | Throttle |
| `state` | État | State |
| `stateOff` | Arrêté | Off |
| `stateStarting` | Démarrage… | Starting… |
| `stateRunning` | En marche | Running |
| `stateStopping` | Arrêt… | Stopping… |
| `stateLimiter` | Rupteur | Limiter |
| `holdThrottle` | Maintenir pour accélérer | Hold to rev |
| `startEngine` | Démarrer le moteur | Start the engine |
| `stopEngine` | Couper le moteur | Stop the engine |
| `bootTitle` | Configurez. Accélérez. Écoutez. | Tune. Rev. Listen. |
| `bootText` | Un moteur 4 cylindres synthétisé… | A four-cylinder engine synthesized… |
| `bootCta` | Démarrer le moteur | Start the engine |
| `bootHint` | Casque recommandé… | Headphones recommended… |
| `protoNote` | Prototype I4… | I4 prototype… |
| `footer` | 100 % procédural · aucun sample | 100% procedural · zero samples |

## 9. Accessibilité

- Contraste AA minimum (4,5:1 pour le texte).
- Focus visible sur tous les contrôles.
- `aria-label` sur les boutons icônes.
- `aria-live="polite"` sur l'état moteur.
- `role="img"` + `aria-label` sur le compte-tours, avec valeur textuelle.
- Sliders avec `<label>` associé.
- Pas d'information uniquement par la couleur (ajouter un texte).
- `prefers-reduced-motion` : désactiver les animations d'aiguille et les glows.
- Navigation clavier complète.
- Zoom jusqu'à 200 % sans perte de fonction.

## 10. Responsive

| Breakpoint | Comportement |
|---|---|
| ≥ 1100 px | 3 colonnes |
| 760–1099 px | 2 colonnes, instrument en haut |
| < 760 px | 1 colonne, instrument en premier |
| < 420 px | Réduction des paddings, police adaptée |

Ordre mobile recommandé :

1. Compte-tours + état.
2. Bouton gaz + démarrer/couper.
3. Moteur.
4. Son.
5. Footer.

## 11. États visuels

| État | Indice visuel |
|---|---|
| `OFF` | Aiguille à 0, bouton « Démarrer », panneau légèrement désaturé |
| `STARTING` | Aiguille qui monte, bouton « Démarrage… », spinner discret |
| `RUNNING` | Aiguille active, pad gaz actif, glow accent |
| `STOPPING` | Aiguille qui descend, pad désactivé |
| `LIMITER` | Zone rouge pulsante, voyant, texte « Rupteur » |
| `ERROR` | Toast rouge, message explicite, bouton réessayer |

## 12. Ton et microcopy

- Direct, technique, pas enfantin.
- Pas de jargon inutile : « Rupteur » plutôt que « rev limiter » en FR.
- Les erreurs expliquent **quoi faire** :
  - « Le navigateur ne supporte pas l'audio temps réel. Essayez Chrome ou Edge. »
  - « Le son n'a pas pu démarrer. Cliquez à nouveau sur Démarrer. »
- Les limites sont assumées :
  - « Le MP3 peut produire un gap. Utilisez le WAV pour les jeux. »

## 13. Assets visuels

- Logo textuel `OS` dans un carré arrondi.
- Icônes SVG inline (pas de librairie).
- Pas de photos, pas de textures lourdes.
- Fond en dégradés radiaux + grille subtile en CSS.
- Favicon SVG inline.

## 14. Performance visuelle

- Aiguille mise à jour via `transform: rotate()` (composited).
- Pas de `box-shadow` animé en continu.
- Pas de filtre SVG coûteux sur mobile.
- `will-change` uniquement sur l'aiguille.
- Éviter les re-renders DOM inutiles : mettre à jour les textes seulement si la
  valeur change.
