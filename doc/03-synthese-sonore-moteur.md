# 03 — Synthèse sonore et fonctionnement du moteur

> Document de référence technique. Il explique ce qu'il faut modéliser pour que
> chaque architecture et chaque échappement sonne de façon crédible, sans sample.

## 1. Le cycle à quatre temps

Un moteur thermique à allumage commandé réalise un cycle en **720° de rotation
vilebrequin** (2 tours), réparti en 4 temps :

1. **Admission** : le piston descend, la soupape d'admission s'ouvre.
2. **Compression** : le piston remonte, mélange comprimé.
3. **Combustion / détente** : l'étincelle enflamme le mélange, la pression pousse
   le piston.
4. **Échappement** : le piston remonte, la soupape d'échappement évacue les gaz.

Chaque cylindre produit **une impulsion de pression par cycle**, soit une fois
tous les 2 tours. Le son du moteur est la superposition :

- des **impulsions d'échappement** (les plus audibles) ;
- du **bruit d'admission** ;
- des **bruits mécaniques** (culbuteurs, chaîne, injecteurs) ;
- des **résonances** de la ligne d'échappement et de la carrosserie ;
- des **auxiliaires** (turbo, compresseur, ventilateur).

## 2. Fréquences fondamentales

Notations :

- `RPM` : régime en tours par minute.
- `N` : nombre de cylindres.
- `f_rot = RPM / 60` : fréquence de rotation (Hz), aussi appelée **ordre 1**.
- `f_cycle = RPM / 120` : fréquence de cycle d'un cylindre (Hz).
- `f_fire = RPM / 120 × N` : fréquence de tir totale, pour un moteur à tir régulier.

### 2.1 Ordres moteur

Un **ordre k** est un multiple de la fréquence de rotation :

```text
f_ordre(k) = k × RPM / 60
```

Le contenu spectral d'un moteur se lit en ordres :

| Ordre | Origine | Effet perçu |
|---|---|---|
| 0,5 | Alternance des bancs / cycle 720° | Grondement, « thump » V8 cross-plane |
| 1 | Rotation du vilebrequin | Ronronnement de base |
| 2 | Fréquence de tir d'un I4 | Tonalité principale I4 |
| 3 | Fréquence de tir d'un I6 | Tonalité principale I6 |
| 4 | Fréquence de tir d'un V8 | Tonalité principale V8 |
| 5 | Fréquence de tir d'un V10 | Hurlement V10 |
| 6 | Fréquence de tir d'un V12 | Stridente V12 |

Pour un moteur 4 temps à tir régulier, l'ordre dominant est **N / 2**.

### 2.2 Fréquence de tir

```text
f_fire = RPM / 120 × N
```

Exemples à 900 tr/min :

| Architecture | Cylindres | Impulsions / tour | f_fire (Hz) |
|---|---:|---:|---:|
| I3 | 3 | 1,5 | 22,5 |
| I4 | 4 | 2 | 30,0 |
| I5 | 5 | 2,5 | 37,5 |
| I6 | 6 | 3 | 45,0 |
| V6 | 6 | 3 | 45,0 |
| V8 | 8 | 4 | 60,0 |
| V10 | 10 | 5 | 75,0 |
| V12 | 12 | 6 | 90,0 |
| Boxer 4 | 4 | 2 | 30,0 |
| Rotatif 2 rotors | 2 rotors | 2 | 30,0 |

À 7 000 tr/min : I4 ≈ 233 Hz, I6 = 350 Hz, V8 ≈ 467 Hz, V10 ≈ 583 Hz, V12 = 700 Hz.
C'est cette fréquence qui donne la **hauteur perçue** du moteur.

### 2.3 Période entre impulsions

Pour un tir régulier :

```text
T_pulse = 120 / (RPM × N)   [secondes]
```

À 850 tr/min sur un I4 : `T_pulse = 120 / (850 × 4) = 35,3 ms`, soit 28,3 Hz.
À 6 800 tr/min : `T_pulse = 4,4 ms`, soit 227 Hz.

## 3. Architectures et signatures sonores

### 3.1 Tableau de synthèse

| Architecture | Intervalle de tir | Bancs | Caractère | Modélisation |
|---|---|---|---|---|
| **I3** | 240° | 1 | Rauque, irrégulier, grave | 3 pulses décalés, forte modulation 1,5× |
| **I4** | 180° | 1 | Plat, franc, ordre 2 dominant | 4 pulses réguliers, pulse net |
| **I5** | 144° | 1 | Warble, entre I4 et I6 | 5 pulses, légère inhomogénéité |
| **I6** | 120° | 1 | Très lisse, soyeux, ordre 3 | 6 pulses, faible rugosité |
| **V6 60°** | 120° | 2 | Compact, métallique | 2 bancs décalés de 60° |
| **V6 90° odd-fire** | irrégulier | 2 | Grondement, lope | Bancs à intervalles 90/150° |
| **V8 cross-plane** | 90° global | 2 | Burble américain, grondement | Bancs irréguliers 90/180/270° |
| **V8 flat-plane** | 90° global | 2 | Criard, aigu, « scream » | Bancs réguliers 180°, décalés 90° |
| **V10** | 72° | 2 | Hurlement haut, ordre 5 | Bancs de 5, décalage 36–72° |
| **V12** | 60° | 2 | Très lisse, aigu, noble | Bancs de 6, décalage 60° |
| **Boxer 4** | 180° | 2 | Rumble, grondement | Collecteurs inégaux, délais différents |
| **Boxer 6** | 120° | 2 | Plat, grave, Porsche-like | Bancs réguliers, résonance basse |
| **Rotatif 2 rotors** | 2 impulsions/tour | 1 | Buzzy, métallique, aigu | Impulsions courtes, forte distorsion |

### 3.2 Ordres d'allumage usuels (exemples)

| Moteur | Ordre d'allumage | Remarque |
|---|---|---|
| I4 | 1-3-4-2 | Le plus courant |
| I6 | 1-5-3-6-2-4 | Classique BMW |
| V8 cross-plane Ford | 1-3-7-2-6-5-4-8 | Variante courante |
| V8 cross-plane GM | 1-8-4-3-6-5-7-2 | Burble typique |
| V8 flat-plane | 1-5-3-7-4-8-2-6 | Ferrari 458, GT350 |
| V10 | 1-6-5-10-2-7-3-8-4-9 | Lamborghini |
| V12 | 1-12-5-8-3-10-6-7-2-11-4-9 | Exemple Ferrari |
| Boxer 4 | 1-3-2-4 | Subaru, collecteurs inégaux |

> Les ordres exacts varient selon les constructeurs. Le modèle doit surtout
> reproduire la **cadence des impulsions par banc**, pas seulement la liste.

### 3.3 Pourquoi un V8 cross-plane « burble »

Le vilebrequin cross-plane a des manetons à 90°. La séquence de tir est régulière
au niveau du moteur (toutes les 90°), mais **chaque banc reçoit des impulsions à
intervalles irréguliers** (90°, 180°, 270°). Si les deux bancs ont des chemins
d'échappement différents (longueurs, résonances), le mélange produit une
alternance de pulses forts et faibles : c'est le **burble**.

Un V8 flat-plane a des manetons à 180° : chaque banc tire régulièrement toutes
les 180°, et les deux bancs sont décalés de 90°. Le résultat est plus régulier,
plus aigu, sans le burble grave : c'est le **scream** des V8 italiens.

### 3.4 Pourquoi un boxer « rumble »

Le flat-4 Subaru doit son rumble en grande partie à ses **collecteurs de longueur
inégale**. Les impulsions des deux bancs arrivent avec des délais différents, ce
qui crée des interférences et renforce certains ordres graves. Le modèle doit
donc appliquer un **délai et un filtre différents par banc**, et non se contenter
d'un train d'impulsions unique.

### 3.5 Rotatif

Un moteur Wankel 2 rotors produit **2 impulsions par tour** de vilebrequin, comme
un I4 4 temps, mais avec :

- des impulsions plus courtes et plus énergétiques ;
- une température d'échappement plus élevée ;
- un timbre plus « buzzy », riche en hautes fréquences ;
- un son d'admission très présent.

On le modélise avec la même cadence qu'un I4, mais un pulse plus court, plus de
distorsion et un filtre passe-bas plus ouvert.

Au ralenti, un bi-rotor à ports larges (bridgeport, half-bridge) prend un rythme
irrégulier « brap brap » : le recouvrement admission/échappement contaminé par
les gaz brûlés provoque des ratés et des impulsions fortes/faibles. Le modèle
applique donc, uniquement près du ralenti et à faible papillon, une modulation
basse fréquence (environ 5–10 Hz) des impulsions, plus un souffle grave, qui
disparaît en montant en régime ou en ouvrant les gaz.

## 4. Acoustique de l'échappement

### 4.1 Chemin des gaz

```text
soupape d'échappement
  → conduit de culasse
  → collecteur primaire (longueur L1)
  → collecteur secondaire / 4-2-1
  → descente
  → catalyseur
  → résonateur
  → silencieux
  → sortie / tailpipe
```

Chaque élément agit comme un **filtre** et un **résonateur** :

| Élément | Effet acoustique |
|---|---|
| Collecteur primaire | Résonance quart d'onde `f ≈ c / (4L)` ; accorde le scavenging |
| 4-1 vs 4-2-1 | Répartition des pulses, couple et timbre |
| Collecteur inégal | Délais différents → rumble (boxer) |
| Catalyseur | Perte de charge, absorption des hautes fréquences |
| Résonateur | Atténuation d'une bande étroite (drone) |
| Silencieux à chambres | Filtrage passe-bas, résonances internes |
| Silencieux absorbant | Atténuation large bande, moins de résonances |
| X-pipe | Mélange les bancs, modifie les ordres |
| H-pipe | Couplage plus faible, grave plus présent |
| Valve | Bypass du silencieux à charge/regime élevé |
| Tailpipe | Rayonnement, résonance de longueur |

### 4.2 Formules utiles

Résonance quart d'onde d'un tube ouvert-fermé :

```text
f = c / (4L)
```

avec `c ≈ 500–700 m/s` dans les gaz chauds et `L` la longueur du primaire.

Résonateur de Helmholtz :

```text
f = (c / 2π) × sqrt(A / (V × L_neck))
```

avec `A` la section du col, `V` le volume de la cavité, `L_neck` la longueur du col.

Ces formules servent à **placer** les résonances, pas à simuler la CFD. Le but est
un modèle paramétrique crédible.

### 4.3 Presets d'échappement

| Preset | Passe-bas | Saturation | Corps | Présence | Pops | Description |
|---|---:|---:|---:|---:|---:|---|
| **Stock** | 1 800 Hz | 1,3 | +4 dB | +2 dB | 0,05 | Feutré, civilisé |
| **Sport** | 4 200 Hz | 2,2 | +2 dB | +5,5 dB | 0,30 | Plus libre, médiums présents |
| **Cat-back** | 3 200 Hz | 1,7 | +3 dB | +3 dB | 0,15 | Intermédiaire |
| **Ligne directe** | 8 000 Hz | 2,6 | +1 dB | +6 dB | 0,50 | Brut, très brillant |
| **Course** | 6 000 Hz | 2,8 | 0 dB | +7 dB | 0,60 | Extrême, résonances marquées |

### 4.4 Presets d'induction

| Preset | Sifflement | Stututu | Pitch stututu | Souffle | Description |
|---|---:|---:|---:|---:|---|
| **Atmo** | 0 | 0 | — | 0 | Réponse linéaire, son brut |
| **Turbo** | 0,85 | 0,80 | 0,50 | 0 | Sifflement tonal + stututu, sans souffle parasite |
| **Compresseur** | 0,55 | 0 | — | 0,25 | Whine continu + rugissement d'admission |
| **Blow-off** | 0,60 | 1,00 | 0,55 | 0 | Turbo avec stututu renforcé |

## 5. Autres sources sonores

### 5.1 Admission

- Bruit large bande filtré entre ~200 et 1 500 Hz.
- Pic de résonance de boîte à air.
- Sifflement du papillon à faible ouverture.
- Niveau proportionnel au throttle et au régime.

### 5.2 Mécanique

- Culbuteurs / poussoirs : cliquetis à la fréquence d'arbre à cames (`RPM/120`).
- Chaîne / courroie : whine à une fréquence proportionnelle au régime.
- Injecteurs : ticks courts, haute fréquence.
- Niveau faible, mais indispensable au réalisme au ralenti.

### 5.3 Turbo

- Le sifflement de roue compresseur est lié à la **fréquence de passage des aubes** :

```text
f_blade = (RPM_turbo / 60) × nombre_d_aubes
```

- À 100 000–200 000 tr/min avec 8–12 aubes, la fréquence est souvent
  ultrasonique ; le sifflement audible vient aussi de la résonance du conduit et
  du surge.
- Modéliser : une tonalité à bande étroite 3–8 kHz, un bruit filtré séparé, et
  une dynamique de **spool** (montée en régime du turbo avec retard).
- Le turbo **étouffe** les pulses d'échappement en amont et ajoute un sifflement.
- Le souffle large bande est coupé par défaut sur Turbo et Blow-off pour éviter
  le bruit d'air pendant l'accélération. Le curseur **Souffle** permet de le
  réintroduire si on le souhaite.
- Au lever de pied après charge, la surpression remonte dans le compresseur :
  c'est le **compressor surge**, entendu comme un « stututu » de pulsations
  rapides (4–12 Hz selon le curseur **Pitch stututu**). Il n'apparaît que si le
  turbo était en charge, et pas à chaque lever de pied. Une blow-off valve
  classique fait plutôt un « pshh » ; le preset Blow-off exagère volontairement
  le stututu, avec un déclenchement aléatoire et un temps de recharge.

### 5.4 Compresseur volumétrique

- Whine mécanique 8–15 kHz.
- Rugissement d'admission.
- Réponse immédiate (pas de lag turbo).

### 5.5 Rupteur

- Coupure d'allumage à haute fréquence (10–20 Hz).
- Le régime rebondit autour du limiteur.
- Le son « broute », avec des pops dans l'échappement.
- Ne pas couper le son : couper le **couple** et **gater** les impulsions.

### 5.6 Overrun / décélération

- Papillon fermé à haut régime → mélange riche, explosions dans l'échappement.
- Pops et crackles aléatoires, plus forts sur les échappements libres.
- Modéliser par des impulsions de bruit filtré, à probabilité contrôlée.

## 6. Modèle de synthèse proposé

### 6.1 Couches

```text
Couche 1 — Impulsions de combustion (par cylindre)
Couche 2 — Trajet échappement par banc (délai, résonances, gain)
Couche 3 — Corps tonal (ordres, formants)
Couche 4 — Admission (bruit filtré, sifflement)
Couche 5 — Mécanique (ticks, whine)
Couche 6 — Turbo / compresseur
Couche 7 — Rupteur / overrun (pops)
Couche 8 — Saturation, EQ, stéréo, ambiance
```

### 6.2 Impulsion de combustion

Pour chaque cylindre, à l'angle de tir :

```text
pulse(t) = env_fast(t) × (a × sin(2π f1 t) + b × noise)
         + env_slow(t) × c × sin(2π f2 t)
```

Valeurs de départ :

| Paramètre | Valeur | Rôle |
|---|---|---|
| `f1` | 180–220 Hz | Attaque du pulse |
| `f2` | 70–90 Hz | Corps grave |
| `tau_fast` | 1,5–3,5 ms | Netteté de l'attaque |
| `tau_slow` | 8–17 ms | Queue du pulse |
| `a` | 0,5 | Poids de l'attaque |
| `b` | 0,35 | Rugosité |
| `c` | 0,7 | Poids du grave |

Le **throttle** réduit `tau_fast` (pulse plus sec) et augmente `b` (plus de bruit).
Le **régime** ne change pas la forme du pulse, seulement sa cadence : c'est ce qui
fait monter la hauteur perçue.

### 6.3 Chaîne échappement

```text
pulses
  → passe-haut 30–40 Hz        (supprime le DC et l'infra)
  → peaking 100–120 Hz         (corps)
  → peaking 280–350 Hz         (présence)
  → passe-bas (preset)         (silencieux)
  → saturation tanh            (chaleur, crackle)
  → gain master
```

Les coefficients sont recalculés **par bloc** à partir de `rpm`, `throttle` et
`brightness`, puis lissés.

### 6.4 Bancs et délais

Pour les architectures en V ou boxer :

- deux trains d'impulsions, un par banc ;
- délai et filtre différents par banc ;
- gains différents selon le banc ;
- mélange final.

C'est ce qui distingue un V8 cross-plane d'un flat-plane, et un boxer d'un I4.

### 6.5 Mapping des paramètres

| Entrée | Effet |
|---|---|
| `rpm` ↑ | `f_fire` ↑, coupe-haut ↑, volume perçu ↑, rugosité ↑ |
| `throttle` ↑ | pulse plus sec, bruit ↑, saturation ↑, admission ↑ |
| `brightness` ↑ | coupe-haut ↑, présence ↑, moins de corps |
| `load` ↑ | température ↑, résonances décalées (phase 4) |
| `limiter` | gate des pulses, pops, rebond |
| `overrun` | pops aléatoires |

### 6.6 Stéréo et espace

- Léger délai (0,3–0,8 ms) entre canaux.
- Bruit d'admission légèrement décorrélé.
- Réverbération courte et discrète (IR synthétique ou delay network).
- Éviter un centre trop mono : le moteur doit occuper l'espace.

## 7. Calibration et écoute

### 7.1 Méthode

1. Définir les cibles par architecture (fréquence de tir, ordres dominants).
2. Régler le pulse et la chaîne de filtres.
3. Comparer à l'oreille avec des références connues (sans les copier).
4. Mesurer : centroïde spectral, niveau des ordres, RMS, peak, DC.
5. Verrouiller les presets validés.

### 7.2 Métriques de test

| Métrique | Cible |
|---|---|
| Fréquence dominante au ralenti | ≈ `RPM/120 × N` |
| Ordre dominant | `N/2` pour un tir régulier |
| Centroïde spectral | Croît avec le régime et la brillance |
| RMS | Stable entre ralenti et rupteur (± 6 dB) |
| Peak | ≤ −1 dBFS après normalisation |
| DC | < −60 dBFS |
| Discontinuité de boucle | < −80 dBFS |

### 7.3 Sécurité auditive

- Limiteur master (tanh + clamp).
- Volume par défaut modéré (70 %).
- Avertissement casque.
- Pas de pic > 0 dBFS.
- Fondu au démarrage et à l'arrêt.

## 8. Références

- <https://github.com/markeasting/engine-audio> — approche par samples et crossfade.
- <https://developer.mozilla.org/en-US/docs/Web/API/AudioWorkletNode>
- <https://developer.mozilla.org/en-US/docs/Web/API/OfflineAudioContext>
- <https://github.com/zhuker/lamejs> — encodeur MP3 JS.
- Notions d'acoustique automobile : ordres moteur, résonance quart d'onde,
  résonateur de Helmholtz, transmission loss.
