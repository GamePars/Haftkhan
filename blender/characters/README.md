# Characters — Blender build (2.2)

Ten stylized characters for «هفت‌خان» built procedurally in Blender 4.5 LTS (headless `bpy`), exported as skinned glTF
into `game/src/assets/models/characters/*.glb` and posed in-engine on their bones (`game/src/entities/{hero,actors,bosses}.js`).

| module | model | budget (tris) | bones |
|---|---|---|---|
| `hero.py` | Rostam on Rakhsh (leopard tunic, girih saddle blanket, گرز گاوسر) | 15 000 | horse `root, body, neck, head, ear_L/R, tail_1..3, leg_FL/FR/BL/BR_upper/lower`; rider `hips, torso, rider_head, arm_L/R_upper/fore, hand_R, mace, sash_1..3` |
| `div_sepid.py` | Div Sepid — black skin, white lion mane, iron helmet, glowing eyes, millstone club | 8 000 | `root, body, head, jaw, mane, arm_L/R_upper/fore, leg_L/R_upper/lower, club, tail_1..2` |
| `lion.py` | lion of the grove | 5 000 | `root, body, neck, head, jaw, mane, leg_FL/FR/BL/BR_upper/lower, tail_1..2` |
| `dragon.py` | azhdaha — flying serpent, 4-bone neck, horned head, bat wings | 7 000 | `root, body, neck_1..4, head, jaw, wing_L/R_inner/outer, tail_1..3` |
| `witch.py` | زنِ جادو — two meshes on one rig: `witch_fair_*` / `witch_hag_*`, orb | 5 000 | `root, body, head, jaw, hair_1..2, arm_L/R_upper/fore, veil_1..3` |
| `olad.py` | young border lord — scale mail, plumed helmet, shield, lasso | 5 000 | `root, body, head, jaw, plume, arm_L/R_upper/fore, lasso, leg_L/R_upper/lower` |
| `arjang.py` | div general — bronze scales, horned helmet, red mane, spear | 6 000 | `root, body, head, jaw, mane, arm_L/R_upper/fore, spear, leg_L/R_upper/lower` |
| `simorgh.py` | Simorgh — orange body, teal wings, crest, banded tail | 4 500 | `root, body, neck, head, beak, crest, wing_L/R_inner/outer, tail_1..3` |
| `sheep.py` | guide sheep with a waterskin | 1 500 | `root, body, neck, head, jaw, leg_FL/FR/BL/BR, tail` |
| `soldier.py` | div soldier (khan-6 charger) — red-black, horned helm, club | 2 500 | `root, body, head, jaw, arm_L/R_upper/fore, club, leg_L/R_upper/lower` |

## Build

```sh
python3 blender/characters/build_all.py            # all ten → game/src/assets/models/characters/ (prints tris / bytes / bones)
python3 blender/characters/build_all.py lion witch  # a subset
```

One module alone (dash-free options, Blender keeps parsing `--xxx`):

```sh
blender --background --factory-startup --python-exit-code 1 --python blender/characters/lion.py -- /tmp/lion.glb \
        render=/tmp/lionprev cy views=front,right,back,q34 res=480
```

* `render=DIR` renders a contact sheet (Workbench always; `cy` adds a Cycles CPU sheet), `views=…`, `res=…`, `focus=x,y,z,r`
  (close-up), `hide=prefix,…` (keep meshes out of the sheet — e.g. the other witch form), `noexport`, `norender`.
* Rendering needs a GL context; on a headless box point `LD_LIBRARY_PATH` / `__EGL_VENDOR_LIBRARY_DIRS` at a software
  EGL (`mesa-egl`), as `build_all.py` does with `MESA_EGL`. The export itself does not need it.
* Blender renders are only a first check — the final judge is the in-engine preview:
  `python3 scripts/preview_glb.py --glb game/src/assets/models/characters/<m>.glb --views front,back,game,side --start-server`
  (and `--pose '{"<bone>": [30, 0, 0]}'` for skinning tests), plus `scripts/qa/t_chars_shots.js` through `hk_harness.py`.

## How a model is made

1. `common.M` lofts (`sweep` with Catmull-Rom and asymmetric up/down radii, `lathe`, `ell`, `curtain` for hair sheets,
   wings and trains) → one shell mass → `sculpt()` (voxel remesh + Laplacian smooth + decimate to the budget).
2. `paint()` — vertex colours from masks and noise (`worley`, `vnoise`, `rosettes`): patterns must be bold (~3–5 cm vertex spacing).
3. Armature + analytic skin weights from positional masks (`humanoid_weights`, `quadruped_weights`, `weight`); props are rigid
   (`rigid_all`). `upright()` gives every bone an identity rest frame relative to its parent, so in three.js a positive
   `rotation.x` swings a hanging limb forward and pitches an upright one back — the same convention as the legacy group rigs.
4. `finalize()` (or `merge`) groups the objects by material into one skinned mesh per material: `VC…` (vertex colour,
   `VC_metal` = specular), `emit_*` (emissive eyes/orb), then `export()` → glTF (Y-up, vertex colours, no animation).
5. In the game: `instantiate(name)` → `stylize()` (outline + rim, see `loadCharacter` in `entities/actors.js`) → `Rig` →
   procedural animation with the handle contracts of the art bible §7.2.
