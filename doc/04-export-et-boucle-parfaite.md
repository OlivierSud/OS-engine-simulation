# 04 — Export audio et boucle parfaite

> Objectif : produire un fichier utilisable directement dans un jeu vidéo, dont la
> lecture en boucle ne produit ni clic, ni gap, ni variation de hauteur.

## 1. Exigences d'export

| ID | Exigence | Valeur cible |
|---|---|---|
| E-01 | Format principal | WAV PCM |
| E-02 | Format secondaire | MP3 (écoute / preview) |
| E-03 | Fréquences | 44 100 ou 48 000 Hz |
| E-04 | Profondeurs | 16 ou 24 bits |
| E-05 | Canaux | Mono ou stéréo |
| E-06 | Durée | Nombre entier de cycles moteur |
| E-07 | Niveau | Pic ≤ −1 dBFS |
| E-08 | DC | < −60 dBFS |
| E-09 | Boucle | Points `smpl` renseignés, start=0, end=N−1 |
| E-10 | Reproductibilité | Même config + même seed = même fichier |
| E-11 | Nommage | Automatique et explicite |
| E-12 | Métadonnées & profil complet | JSON véhicule/moteur (son + physique + transmission) |

## 2. Pourquoi une boucle « parfaite » est difficile

Un moteur produit :

- des composantes **périodiques** (tir, rotation, ordres) ;
- des composantes **non périodiques** (bruit, pops, turbulence) ;
- des **transitoires** (démarrage, coupure).

Si on coupe le signal à un instant arbitraire, la différence entre le dernier et le
premier échantillon crée un **clic**. Même sans clic audible, un décalage de phase
peut produire un **saut de hauteur** ou une **annulation** au point de boucle.

La stratégie est double :

1. **Aligner la période** : la durée de la boucle est un multiple entier du cycle
   moteur, donc toutes les composantes périodiques sont en phase.
2. **Replier la queue** : on rend quelques millisecondes de plus que la boucle, puis
   on fond cette queue dans le début pour raccorder les composantes non
   périodiques.

## 3. Calcul de la durée

### 3.1 Formule

Pour un moteur 4 temps, un cycle = 2 tours = 720°.

```text
L = C × 120 / RPM          [secondes]
```

avec `C` = nombre de cycles moteur.

Nombre d'échantillons :

```text
N = round(L × fs)
```

Comme `N` doit être entier, on ajuste légèrement le régime réel :

```text
RPM_eff = C × 120 × fs / N
```

L'écart est généralement inférieur à 0,01 tr/min, donc inaudible.

### 3.2 Exemple

Ralenti 850 tr/min, 8 cycles, 48 kHz :

```text
L        = 8 × 120 / 850 = 1,1294117647 s
N        = round(1,1294117647 × 48000) = 54 212
RPM_eff  = 8 × 120 × 48000 / 54212 = 849,9963 tr/min
```

Durée exacte du fichier : `54 212 / 48 000 = 1,1294166667 s`.
Écart avec la durée théorique : 0,005 ms. Inaudible.

### 3.3 Choix du nombre de cycles

| Cycles | Durée à 850 tr/min | Usage |
|---:|---:|---|
| 4 | 0,565 s | Test rapide |
| 8 | 1,129 s | Boucle courte, jeu |
| 16 | 2,259 s | Boucle plus naturelle |
| 32 | 4,518 s | Évite la répétition perceptible |

Recommandation par défaut : **16 cycles** pour un idle naturel, **8 cycles** pour
un fichier léger.

### 3.4 Alignement de phase

À la fin de la boucle, l'angle vilebrequin doit être un multiple de `4π` (2 tours) :

```text
θ_fin = C × 4π
```

Toutes les impulsions de combustion, y compris les architectures à tir irrégulier,
retombent sur la même phase au début de la boucle. C'est la condition nécessaire
pour un raccord sans saut.

## 4. Pipeline de rendu

```text
1. Verrouiller la configuration (architecture, échappement, rpm, seed)
2. Calculer C, L, N, RPM_eff
3. Créer OfflineAudioContext(2, N + F, fs)   // F = queue de crossfade
4. Instancier le même AudioWorklet
5. Régler rpm = RPM_eff, throttle = 0 (idle)
6. Rendre N + F échantillons
7. Replier la queue : y[0..F) = crossfade(x[0..F), x[N..N+F))
8. DC block
9. Normaliser à −1 dBFS
10. Dithering (16 bits)
11. Écrire WAV + smpl + cue
12. Option : encoder MP3
13. Fournir le Blob et les métadonnées
```

### 4.1 Crossfade de queue

Soit `F` la longueur du fondu (10–20 ms). Pour `0 ≤ n < F` :

```text
w_in(n)  = cos(π/2 × n/F)
w_out(n) = sin(π/2 × n/F)
y[n]     = x[n] × w_in(n) + x[N+n] × w_out(n)
```

Pour `n ≥ F` : `y[n] = x[n]`.

La longueur finale reste **exactement N**. La queue n'est jamais ajoutée au
fichier : elle sert uniquement à raccorder.

### 4.2 Alternative : bruit périodique

Pour un raccord théoriquement parfait, le bruit peut être synthétisé comme une
somme de sinusoïdes aux harmoniques de `1/L` avec des phases aléatoires. Le signal
est alors périodique par construction. C'est plus coûteux ; le crossfade est la
méthode retenue pour la v1.

### 4.3 Suppression DC

Filtre one-pole :

```text
y[n] = x[n] − x[n−1] + R × y[n−1]
R ≈ 0,999 (48 kHz)
```

Vérifier ensuite `|mean(y)| < 10^(−60/20)`.

### 4.4 Normalisation

```text
peak = max(|y[n]|)
gain = 10^(−1/20) / peak      // cible −1 dBFS
y[n] = y[n] × gain
```

Si le signal est silencieux (`peak < 1e-9`), ne pas normaliser.

### 4.5 Dithering

Pour 16 bits, ajouter un bruit TPDF d'amplitude ±1 LSB avant quantification :

```text
d = (random() − random()) / 32768
y16 = clamp(round((y + d) × 32767), −32768, 32767)
```

Pour 24 bits, le dithering est optionnel.

## 5. Format WAV

### 5.1 Structure RIFF

```text
"RIFF"  uint32 tailleFichier−8  "WAVE"
  "fmt " uint32 16  uint16 format=1  uint16 canaux
         uint32 fs  uint32 byteRate  uint16 blockAlign  uint16 bits
  "data" uint32 tailleData  <échantillons PCM little-endian>
  "smpl" uint32 tailleSmpl  <points de boucle>
  "cue " uint32 tailleCue   <points de repère>    (optionnel)
```

### 5.2 Chunk `smpl`

```text
uint32 manufacturer
uint32 product
uint32 samplePeriod        // nanosecondes par échantillon
uint32 midiUnityNote       // 60
uint32 midiPitchFraction
uint32 smpteFormat
uint32 smpteOffset
uint32 numSampleLoops
uint32 samplerData
// pour chaque boucle :
uint32 cuePointID
uint32 type                // 0 = forward
uint32 start               // 0
uint32 end                 // N−1
uint32 fraction
uint32 playCount           // 0 = infini
```

Taille totale : `36 + 24 × numSampleLoops` octets.

### 5.3 Chunk `cue `

```text
uint32 numCuePoints
// par point :
uint32 cuePointID
uint32 position
char[4] dataChunkID        // "data"
uint32 chunkStart
uint32 blockStart
uint32 sampleOffset
```

### 5.4 PCM

| Bits | Encodage |
|---:|---|
| 16 | int16 little-endian signé |
| 24 | 3 octets little-endian signés (complément à 2) |

## 6. MP3

### 6.1 Encodeur

`lamejs` :

```ts
const encoder = new lamejs.Mp3Encoder(channels, sampleRate, 192);
const left = new Int16Array(block);
const right = new Int16Array(block);
const mp3 = encoder.encodeBuffer(left, right);
// ... puis encoder.flush()
```

### 6.2 Limite gapless

Le MP3 ajoute :

- un **délai d'encodeur** (souvent ~576 échantillons) ;
- un **padding** en fin de fichier.

Sans métadonnées gapless (LAME tag / Xing), le décodage produit un silence au
début et/ou une fin incomplète. **Une boucle MP3 n'est donc pas garantie sans gap.**

Conséquences :

- le WAV est le **format de référence** pour les jeux ;
- le MP3 est proposé pour l'écoute, le partage, la prévisualisation ;
- l'UI affiche un avertissement explicite ;
- ne jamais prétendre qu'un MP3 boucle parfaitement.

### 6.3 Alternative future

- OGG Vorbis (boucle souvent mieux gérée selon le moteur).
- FLAC (sans perte, boucle propre, plus lourd).
- WAV 24 bits pour la production.

## 7. Nommage et métadonnées

### 7.1 Convention

```text
engine_<arch>_<exhaust>_<rpm>rpm_<fs>_<bits>bit_<canaux>_<cycles>cyc_loop.<ext>
```

Exemple :

```text
engine_i4_stock_850rpm_48000_16bit_stereo_16cyc_loop.wav
```

### 7.2 JSON complet moteur & véhicule (export jeu vidéo)

En plus du WAV et du MP3, l'export propose un fichier **JSON** autonome contenant
**toutes les caractéristiques sonores et physiques** de la configuration active
(moteur, échappement, induction, sliders utilisateur, physique moteur, boîte de
vitesses et véhicule), afin de l'associer directement à une voiture dans un jeu
vidéo qui réimplémente le même générateur procédural :

```json
{
  "schemaVersion": 1,
  "exportedAt": "2026-12-02T10:00:00.000Z",
  "engine": {
    "id": "i4",
    "label": "I4 2.0L",
    "layout": "inline",
    "cylinders": 4,
    "displacementL": 2.0,
    "firingOrder": "1-3-4-2",
    "firingOffsets": [0, 3.14159265, 6.2831853, 9.42477796],
    "banks": [0, 0, 0, 0],
    "bankGains": [1, 1],
    "bankDelays": [0, 0],
    "pulseSharpness": 1,
    "pulseTone": 1,
    "idleBrap": 0
  },
  "physics": {
    "idle": 850,
    "softLimiter": 6600,
    "limiter": 6800,
    "peakTorqueNm": 190,
    "peakTorqueRpm": 4200,
    "inertiaKgM2": 0.5,
    "reactivity": 1
  },
  "exhaust": {
    "id": "sport",
    "lowpassHz": 4200,
    "drive": 2.2,
    "bodyGainDb": 2,
    "presenceGainDb": 5.5,
    "primaryLength": "equal",
    "collector": "4-2-1",
    "xPipe": "h",
    "cat": false,
    "resonator": false,
    "muffler": true,
    "popAmount": 0.3
  },
  "induction": {
    "id": "blowoff",
    "induction": "turbo",
    "turboWhistle": 0.6,
    "flutterAmount": 1,
    "flutterPitch": 0.55,
    "blowAmount": 0
  },
  "sound": {
    "volume": 0.7,
    "brightness": 0.5
  },
  "drivetrain": {
    "gearRatios": [3.45, 2.05, 1.42, 1.08, 0.86, 0.71],
    "finalDrive": 3.9,
    "shiftTimeS": 0.14,
    "autoShift": false
  },
  "vehicle": {
    "massKg": 1320,
    "wheelRadiusM": 0.32,
    "dragAreaM2": 0.68,
    "rollingResistanceCoeff": 0.015,
    "maxBrakeForceN": 10500
  }
}
```

Si une boucle audio a également été rendue dans la session, un bloc optionnel
`loop` (`requestedRpm`, `effectiveRpm`, `cycles`, `samples`, `sampleRate`,
`bitsPerSample`, `channels`, `peakDbfs`, `dcDbfs`, `seed`) est inclus.

## 8. Prévisualisation dans l'application

- `AudioBufferSourceNode` avec `loop = true`.
- Bouton « Écouter la boucle ».
- Affichage de la forme d'onde et du point de boucle.
- Compteur de lectures (ex. 50 tours) pour vérifier l'absence de clic.
- Comparaison A/B : boucle activée / désactivée.

## 9. Intégration jeu vidéo

| Moteur | Réglage |
|---|---|
| **Unity** | `AudioSource.loop = true`, clip WAV sans silence initial |
| **Unreal** | Sound Wave, looping activé, vérifier l'import des points |
| **Godot** | WAV import, loop mode = Forward, loop begin/end |
| **Wwise** | Loop points, markers, conversion |
| **FMOD** | Loop region, seamless |
| **Web** | `AudioBufferSourceNode.loop = true` |

Toujours fournir :

- un WAV **sans silence** au début ni à la fin ;
- des points de boucle explicites ;
- une version mono pour les petits budgets ;
- une version stéréo pour la stéréo.

## 10. Tests de qualité

| ID | Test | Critère |
|---|---|---|
| T-EX-01 | Longueur | `N` échantillons exactement |
| T-EX-02 | Discontinuité | `|y[0] − y[N−1]|` < −60 dB relatif au RMS |
| T-EX-03 | Pic | ≤ −1 dBFS |
| T-EX-04 | DC | < −60 dBFS |
| T-EX-05 | NaN/Inf | 0 occurrence |
| T-EX-06 | Boucle 100× | aucun clic, aucun gap |
| T-EX-07 | `smpl` | start=0, end=N−1, playCount=0 |
| T-EX-08 | Reproductibilité | deux rendus identiques bit à bit |
| T-EX-09 | Lecture tierce | Audacity / `ffprobe` / navigateur |
| T-EX-10 | MP3 | lisible, avertissement affiché |

### 10.1 Détection de clic

```text
d[n] = |y[n] − y[n−1]|
clic si d[n] > k × RMS_local
```

Avec `k` ≈ 8–12 et une fenêtre de 5 ms. À compléter par une écoute humaine.

## 11. UI d'export (phase 5)

```text
┌─────────────────────────────────────────────┐
│ EXPORT DE BOUCLE                            │
│                                             │
│ Régime       [ 850 tr/min ]                 │
│ Cycles       [ 8 | 16 | 32 ]                │
│ Durée        2,259 s                        │
│ Échantillon  [ 44,1 kHz | 48 kHz ]          │
│ Profondeur   [ 16 bits | 24 bits ]          │
│ Canaux       [ Mono | Stéréo ]              │
│ Crossfade    [ 15 ms ]                      │
│ [x] Normaliser à −1 dBFS                    │
│ [x] Points de boucle (smpl)                 │
│                                             │
│ [ Générer ]  [ Écouter ]                    │
│ [ WAV ]  [ MP3 ]  [ JSON véhicule ]         │
│                                             │
│ ⚠ Le MP3 peut produire un gap.              │
│   Utilisez le WAV pour les jeux.            │
└─────────────────────────────────────────────┘
```

## 12. Cas limites

| Cas | Traitement |
|---|---|
| RPM très bas (< 300) | Pulse long, risque de silence entre impulsions ; limiter la plage |
| RPM élevé | Beaucoup d'harmoniques ; vérifier Nyquist |
| Mono | Sommer avec compensation −3 dB ou garder un canal |
| Stéréo | Vérifier la corrélation, éviter un canal vide |
| 24 bits | Pas de dither obligatoire |
| Signal nul | Ne pas normaliser, avertir |
| Changement de config pendant l'export | Verrouiller la config, snapshot |
| Navigateur sans OfflineAudioContext | Message d'erreur, export désactivé |

## 13. Évolutions

- Export OGG/FLAC.
- Export d'une montée en régime (one-shot) + boucle de ralenti.
- Export batch de plusieurs régimes.
- Contrôle de loudness LUFS.
- Métadonnées intégrées (BWF / iXML).
- Signature de boucle dans le nom de fichier.
