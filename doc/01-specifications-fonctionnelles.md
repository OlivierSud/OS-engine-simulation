# 01 — Spécifications fonctionnelles

## 1. Personas

| Persona | Besoin | Contexte |
|---|---|---|
| **Créateur de jeu indépendant** | Obtenir une boucle de moteur propre, libre de droits, pour Unity/Godot | Ne veut pas acheter de pack audio |
| **Passionné d'automobile** | Explorer le son d'un I4, I6, V8, V10, rotatif… | Veut comparer les architectures |
| **Sound designer** | Régler échappement, brillance, volume, régime de boucle | Veut exporter et itérer vite |
| **Curieux** | Comprendre comment un moteur produit son son | Veut une démo immédiate, sans compte |

## 2. User stories

| ID | En tant que… | Je veux… | Afin de… |
|---|---|---|---|
| US-01 | utilisateur | choisir une architecture moteur | entendre la différence entre I4, I6, V8, V12, boxer, rotatif |
| US-02 | utilisateur | régler les paramètres du moteur | façonner le son selon mes goûts |
| US-03 | utilisateur | démarrer et couper le moteur | contrôler quand le son joue |
| US-04 | utilisateur | accélérer au neutre | entendre la montée en régime et le rupteur |
| US-05 | utilisateur | passer les vitesses | tester la configuration en charge |
| US-06 | utilisateur | choisir un échappement | obtenir un son stock, sport, course, turbo… |
| US-07 | sound designer | enregistrer une boucle au ralenti | l'utiliser dans un jeu |
| US-08 | sound designer | écouter la boucle en continu | vérifier qu'elle ne claque pas |
| US-09 | développeur | lancer le site en local en un clic | itérer sans pousser |
| US-10 | utilisateur anglophone | basculer l'interface en anglais | comprendre l'outil |
| US-11 | utilisateur mobile | utiliser l'outil au tactile | tester sans ordinateur |
| US-12 | utilisateur | partager ma configuration | la retrouver ou la montrer |

## 3. Exigences fonctionnelles

### 3.1 Moteur et configuration

| ID | Exigence | Priorité | Critère d'acceptation |
|---|---|---|---|
| F-01 | Choisir une architecture : I3, I4, I6, V6 60°, V6 90° odd-fire, V8 cross-plane, V8 flat-plane, V10, V12, Boxer 4, Boxer 6, Rotatif 2 rotors | Must | Chaque choix change le son de façon audible et le libellé affiché |
| F-02 | Afficher les caractéristiques : cylindrée, cylindres, ordre d'allumage, ralenti, rupteur, couple | Must | Valeurs cohérentes avec le preset |
| F-03 | Régler le ralenti | Should | Le régime cible se stabilise ± 30 tr/min |
| F-04 | Régler le rupteur | Should | Le régime plafonne et rebondit autour de la valeur |
| F-05 | Régler la brillance / le timbre | Should | Le filtre et la distorsion évoluent sans clic |
| F-06 | Régler le volume général | Must | 0 % = silence, 100 % = limiteur de sécurité actif |
| F-07 | Charger des presets célèbres (roadster I4, I6 atmosphérique, muscle car V8, supercar V10/V12, boxer turbo, rotatif) | Should | Chaque preset charge architecture + échappement + réglages |
| F-08 | Sauvegarder la configuration localement | Could | Rechargement de page = réglages conservés |
| F-09 | Partager la configuration par URL | Could | L'URL recharge les mêmes réglages |

### 3.2 Lecture temps réel

| ID | Exigence | Priorité | Critère d'acceptation |
|---|---|---|---|
| F-10 | Démarrer l'audio après un geste utilisateur | Must | Aucun son avant le clic sur « Démarrer » |
| F-11 | Synthèse temps réel réactive au throttle | Must | Latence perceptible < 50 ms |
| F-12 | Ralenti stable avec légère instabilité (« lope ») | Must | Le régime oscille doucement sans caler |
| F-13 | Montée en régime au neutre | Must | 0 → rupteur en 1,5–3 s selon l'inertie |
| F-14 | Rupteur avec coupure et rebond | Must | Le son « broute » près du rupteur |
| F-15 | Coupure du moteur avec décélération | Must | Le régime retombe à 0 en douceur |
| F-16 | Volume de sécurité / limiteur de sortie | Must | Pas d'écrêtage numérique, pas de pic douloureux |
| F-17 | Indicateur visuel du rupteur | Should | Voyant ou zone rouge animée |

### 3.3 Transmission et conduite

| ID | Exigence | Priorité | Critère d'acceptation |
|---|---|---|---|
| F-18 | Afficher le rapport engagé (N, 1…6) | Must | Le rapport suit les actions |
| F-19 | Passer les vitesses au clavier et à l'écran | Must | Montée/descente avec délai de passage |
| F-20 | Calculer le régime à partir de la vitesse et du rapport | Must | En charge, le régime suit la vitesse |
| F-21 | Simuler l'embrayage et le rev-match | Should | Pas de saut brutal de régime |
| F-22 | Afficher la vitesse véhicule | Should | Cohérente avec régime × rapport × circonférence roue |
| F-23 | Freiner | Could | Le véhicule ralentit, le régime suit |
| F-24 | Passer au neutre à tout moment | Must | Le moteur retombe au ralenti |

### 3.4 Échappement

| ID | Exigence | Priorité | Critère d'acceptation |
|---|---|---|---|
| F-25 | Choisir séparément l'échappement (stock, sport, cat-back, ligne directe, course) et l'induction (atmo, turbo, compresseur, blow-off) | Must | Les deux effets se combinent sans se remplacer |
| F-26 | Choisir le collecteur : égal / inégal, 4-2-1 / 4-1 | Should | Le rumble boxer et le burble V8 sont affectés |
| F-27 | Choisir X-pipe / H-pipe | Should | Le mélange des bancs est audible |
| F-28 | Afficher une description courte du système | Should | L'utilisateur comprend l'effet |
| F-29 | Pops et crackles à la décélération | Should | Présents sur les échappements sport/course |
| F-30 | Sifflement turbo / compresseur, stututu et souffle | Should | Audibles selon l'induction choisie, réglables au curseur (intensité, pitch, souffle) |

### 3.5 Enregistrement et export

| ID | Exigence | Priorité | Critère d'acceptation |
|---|---|---|---|
| F-31 | Enregistrer le son au ralenti | Must | Durée et régime conformes au formulaire |
| F-32 | Choisir la durée en cycles moteur | Must | 4, 8, 16, 32 cycles, durée affichée |
| F-33 | Choisir 44,1 ou 48 kHz | Must | Le fichier respecte la fréquence choisie |
| F-34 | Choisir 16 ou 24 bits | Must | Le fichier respecte la profondeur choisie |
| F-35 | Choisir mono ou stéréo | Should | Le fichier respecte le nombre de canaux |
| F-36 | Normaliser à −1 dBFS | Must | Pic ≤ −1 dBFS, pas de clipping |
| F-37 | Supprimer la composante continue | Must | DC offset < −60 dBFS |
| F-38 | Exporter en WAV avec points de boucle | Must | Chunk `smpl` présent, start=0, end=N−1 |
| F-39 | Exporter en MP3 | Should | Fichier lisible, avertissement gapless affiché |
| F-40 | Prévisualiser la boucle en lecture continue | Must | Aucun clic audible sur 50 lectures |
| F-41 | Afficher la forme d'onde | Should | Waveform cohérente avec le son |
| F-42 | Nommer le fichier automatiquement | Should | `engine_i4_stock_850rpm_48k_16bit_loop.wav` |
| F-43 | Exporter la configuration complète en JSON (son DSP, physique moteur, échappement, induction, transmission, véhicule) | Must | Le JSON reflète exactement tous les paramètres actifs et permet d'instancier la voiture dans un moteur de jeu |

### 3.6 Interface et internationalisation

| ID | Exigence | Priorité | Critère d'acceptation |
|---|---|---|---|
| F-44 | Interface bilingue FR/EN | Must | Tout le texte visible bascule, y compris les erreurs |
| F-45 | Mémoriser la langue | Should | Rechargement = même langue |
| F-46 | Compte-tours lisible | Must | Aiguille fluide, zone rouge, valeur numérique |
| F-47 | Indicateur de papillon | Must | Barre 0–100 % |
| F-48 | Bouton d'accélérateur utilisable au doigt | Must | Maintien = throttle, relâchement = ralenti |
| F-49 | Raccourcis clavier | Should | Espace/W = gaz, flèches = vitesses |
| F-50 | Écran d'accueil / démarrage | Must | Explique le son et le geste requis |
| F-51 | Design responsive | Must | Utilisable de 360 px à 1920 px |
| F-52 | Mode réduit / prefers-reduced-motion | Should | Animations atténuées |

### 3.7 Exploitation et développement

| ID | Exigence | Priorité | Critère d'acceptation |
|---|---|---|---|
| F-53 | Déploiement automatique sur GitHub Pages | Must | Push sur `main` → site à jour |
| F-54 | Lancement local en double-clic | Must | Script `.cmd` fonctionnel sous Windows |
| F-55 | Serveur local de production sans dépendance | Should | `node tools/serve.mjs` sert `dist/` |
| F-56 | Afficher la version / le build | Could | Footer ou écran À propos |
| F-57 | Gérer les erreurs audio | Must | Message clair si Web Audio/AudioWorklet indisponible |

## 4. Écrans

### 4.1 Écran de démarrage (overlay)

- Titre, sous-titre, explication courte.
- Bouton principal « Démarrer le moteur ».
- Note casque / volume.
- Mention « 100 % procédural, aucun sample ».
- Gestion d'erreur si l'audio ne démarre pas.

### 4.2 Tableau de bord

- **Colonne gauche** : moteur (architecture, cylindrée, ralenti, rupteur), échappement.
- **Colonne centrale** : compte-tours, valeur RPM, rapport, papillon, état, bouton
  gaz, bouton démarrer/couper.
- **Colonne droite** : son (volume, brillance), aide, raccourcis, langues.
- **Footer** : mention procédurale, lien dépôt, version.

### 4.3 Panneau export (phase 5)

- Régime de la boucle (ralenti par défaut).
- Nombre de cycles, durée calculée.
- Fréquence d'échantillonnage, profondeur, canaux.
- Normalisation, crossfade.
- Boutons : générer, écouter, télécharger WAV, télécharger MP3.
- Waveform + infos de boucle.

### 4.4 Aide / à propos

- Comment fonctionne la synthèse.
- Différences entre architectures.
- Limites connues (MP3 non gapless, navigateurs).
- Crédits et licence.

## 5. Parcours utilisateur principal

```text
Arrivée sur la page
  └─ Écran d'accueil
       └─ Clic « Démarrer le moteur »
            └─ AudioContext + AudioWorklet initialisés
                 └─ Ralenti audible, compte-tours à 850
                      ├─ Maintenir le gaz → montée au rupteur → rebond
                      ├─ Relâcher → retour au ralenti
                      ├─ Passer en 1re → charge → montée en vitesse
                      ├─ Changer d'architecture → nouveau son
                      ├─ Changer d'échappement → nouveau timbre
                      └─ Ouvrir l'export → générer → écouter → télécharger
```

## 6. Modèle de données (conceptuel)

```ts
interface EngineConfig {
  id: string;
  name: { fr: string; en: string };
  architecture: 'I3' | 'I4' | 'I5' | 'I6' | 'V6-60' | 'V6-90' | 'V8-cross' | 'V8-flat'
    | 'V10' | 'V12' | 'BOXER4' | 'BOXER6' | 'ROTARY2';
  cylinders: number;
  displacementL: number;
  firingOrder: number[];
  firingOffsets: number[];      // angles vilebrequin en radians
  bankOf: number[];             // 0 = banc A, 1 = banc B
  idleRpm: number;
  redlineRpm: number;
  limiterRpm: number;
  softLimiterRpm: number;
  peakTorqueNm: number;
  peakTorqueRpm: number;
  inertiaKgM2: number;
  aspiration: 'na' | 'turbo' | 'supercharged';
  exhaustId: string;
}

interface ExhaustConfig {
  id: 'stock' | 'sport' | 'catback' | 'straight' | 'race';
  name: { fr: string; en: string };
  lowpassHz: number;
  drive: number;
  bodyGainDb: number;
  presenceGainDb: number;
  primaryLength: 'equal' | 'unequal';
  collector: '4-1' | '4-2-1';
  xpipe: 'none' | 'h' | 'x';
  cat: boolean;
  resonator: boolean;
  muffler: boolean;
  popAmount: number;            // 0..1
}

interface InductionConfig {
  id: 'na' | 'turbo' | 'supercharged' | 'blowoff';
  induction: 'na' | 'turbo' | 'supercharged';
  turboWhistle: number;         // 0..1
  flutterAmount: number;        // 0..1
}

interface DrivetrainConfig {
  gearRatios: number[];
  finalDrive: number;
  wheelRadiusM: number;
  vehicleMassKg: number;
  shiftTimeS: number;
  clutchStrength: number;
}

interface RecordingConfig {
  rpm: number;                  // ralenti par défaut
  cycles: number;
  sampleRate: 44100 | 48000;
  bitDepth: 16 | 24;
  channels: 1 | 2;
  normalize: boolean;
  fadeMs: number;
  loopMetadata: boolean;
  format: 'wav' | 'mp3';
}
```

## 7. Exigences non fonctionnelles

| ID | Exigence | Cible |
|---|---|---|
| NF-01 | Latence audio | < 50 ms perçue |
| NF-02 | Fluidité UI | 60 fps sur laptop standard |
| NF-03 | CPU audio | < 25 % d'un cœur desktop, < 50 % mobile récent |
| NF-04 | Temps de chargement | < 2 s sur fibre, < 5 s en 4G |
| NF-05 | Poids assets | < 500 Ko hors police, idéalement < 200 Ko |
| NF-06 | Export | Rendu plus rapide que le temps réel |
| NF-07 | Déterminisme | Même configuration + même seed = même WAV |
| NF-08 | Compatibilité | 2 dernières versions Chrome, Edge, Firefox, Safari |
| NF-09 | Accessibilité | Contraste AA, focus visible, labels ARIA |
| NF-10 | Responsive | 360 px → 1920 px |
| NF-11 | Robustesse | Aucun crash si AudioWorklet indisponible |
| NF-12 | Sécurité | Pas d'audio externe, pas d'eval, pas de cookie tiers |
| NF-13 | Vie privée | Aucune donnée envoyée à un serveur |
| NF-14 | Maintenabilité | TypeScript strict, modules < 400 lignes si possible |
| NF-15 | Licence | Code original, attribution du repo de référence |

## 8. Hors périmètre (v1)

- Simulation 3D du véhicule.
- Connexion OBD-II / voiture réelle.
- Multi-joueur, comptes, cloud.
- Plugin VST/AU.
- Synthèse par modèle physique complet (CFD, FEM).
- Reconnaissance automatique d'un enregistrement réel.
- Export batch de centaines de boucles.
- Application mobile native.
- IA générative.

## 9. Critères d'acceptation transverses

1. **Audio** : aucun clic de démarrage, d'arrêt, de changement de régime ou de
   changement de preset.
2. **Boucle** : la discontinuité au point de boucle est inférieure au bruit de
   fond, et la lecture répétée ne produit ni gap ni double transitoire.
3. **Physique** : le régime ne devient jamais négatif, ne diverge pas, et le
   rupteur se comporte de façon stable.
4. **UI** : tous les textes sont traduits, aucun texte brut codé en dur dans le
   rendu final.
5. **Déploiement** : un push sur `main` publie une version fonctionnelle sans
   intervention manuelle (hors activation initiale de Pages).
6. **Local** : un utilisateur avec Node.js peut lancer le site sans connaître npm.

## 10. Questions à trancher plus tard

- Faut-il autoriser l'export à un régime autre que le ralenti ?
- Faut-il un mode « boucle de montée en régime » (one-shot) en plus de la boucle
  de ralenti ?
- Faut-il un contrôle de loudness (LUFS) plutôt qu'une simple normalisation crête ?
- Faut-il proposer des presets verrouillés « signature » et des presets éditables ?
