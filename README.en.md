<div align="center">

# Tiangong Space Station · T-Configuration Editable 3D Model

**Basic T-configuration completed 2022-11-03 · parametric rebuild · single offline file · openable hull panels · clickable sources**

[![License](https://img.shields.io/badge/License-MIT-2ea44f)](LICENSE)
[![three.js](https://img.shields.io/badge/three.js-r170-000000)](https://threejs.org/)
[![Node](https://img.shields.io/badge/Node-%E2%89%A518-5FA04E)](https://nodejs.org/)
[![Build](https://img.shields.io/badge/build-esbuild-646464)](https://esbuild.github.io/)
[![Platform](https://img.shields.io/badge/platform-Web%20%7C%20Windows%20%7C%20Linux-007ec6)]()
[![Language](https://img.shields.io/badge/language-JavaScript-F7DF1E)]()
[![Offline](https://img.shields.io/badge/external%20requests-0-success)]()
[![Size](https://img.shields.io/badge/single%20file-688%20KB-brightgreen)](dist/tiangong-viewer.html)

[中文](README.md) · [English](README.en.md)

![Preview](docs/preview.png)

</div>

## What this is

An editable 3D model and viewer of the **basic T-configuration** of the Tiangong Space Station
(Tianhe core module + Wentian + Mengtian, completed 2022-11-03).

The geometry is fully driven by the parameter table in `src/params.js` — change a number and rebuild
the whole station. Hull skins are modelled as individual panels that can be opened and closed; every
clickable annotation carries a first-hand source link, and anything public sources do not give is
explicitly marked as *estimated*.

| Feature | Notes |
|---|---|
| Parametric modelling | All segment lengths, diameters, offsets and attitudes live in `src/params.js`; `npm run build` rebuilds everything |
| Single offline file | `dist/tiangong-viewer.html` (~688 KB) inlines three.js — **zero external requests**, just open it |
| Openable panels | 139 hull panels grouped by Tianhe / Node / Wentian / Mengtian; maximum opening angles auto-converge on interference |
| Cutaway & x-ray | Three-axis clipping plus a hide-shell mode to inspect the interior racks, bulkheads and hatches |
| Traceable sources | S1–S36 first-hand references (official renders, real launch photos, published descriptions); click a label to open the source |
| Self-check | Built-in coplanar-overlap detection (the usual cause of z-fighting) and interference / clearance review, one click |
| Export | Dump the current parameter set as JSON and the model as glTF 2.0 for downstream work |

## Quick start

```bash
git clone https://github.com/mypc1995/tiangong-space-station.git
cd tiangong-space-station
npm install
npm run build          # → dist/tiangong-viewer.html (~688 KB single file)
npm run serve          # → http://127.0.0.1:8765
```

No dependency install required if you just want to look: download
[`dist/tiangong-viewer.html`](dist/tiangong-viewer.html) and open it in a browser — it runs fully
offline over `file://` as well.

## Model composition

| Module / part | Official figures | How it is modelled | Source |
|---|---|---|---|
| Tianhe core module | 16.6 m long, 4.2 m max diameter, 22.5 t | Node module (spherical Ø2.8 m) + small cylinder + large cylinder + rear passage + resource module | S1, S32–S36 |
| Node module | Spherical Ø2.8 m, 6 openings | 4 radial ports + zenith EVA hatch + forward docking port; skin split into 8 × 3 rings, 24 panels | S32, S33, S35 |
| Wentian lab | 17.9 m, Ø4.2 m, 23 t | Working module + airlock (square shell, round interior) + resource module + 22 payload adapters | S1, S5, S6 |
| Mengtian lab | 17.88 m, Ø4.2 m, 23 t | Working module + cargo airlock + resource module + payload module | S1, S12, S20 |
| Solar arrays | Tianhe 12.6 m / 67 m² per wing; labs 27 m / 138 m² | 4-fold segmented wings, adjustable yaw / roll | S1 |
| Robotic arms | Large arm 10.2 m / 25 t; small arm 5 m / 3 t | Pose is indicative | S1 |

**Measured on this build**: 543 meshes / 56,824 triangles / 139 panels (109 openable, 5 auto-limited)
/ 118 labels.

## Parameters and sources

- Every parameter lives in [`src/params.js`](src/params.js), each tagged *official* or *estimated*.
- The "Sources" panel in the UI lists S1–S36 with descriptions and original links (CCTV, People's
  Daily, Tencent News, China Science and Technology Museum, Wikimedia Commons, …).
- Every sub-value that public sources do not publish (segment lengths, sphere panel layout, hatch
  placement, …) is enumerated in the `ESTIMATED` list and can be edited directly.
- Anything without an official basis is not built: the node-module/small-cylinder junction was
  originally modelled with a protruding metal docking ring, and after checking real photos it was
  removed.

## Self-check: overlap and interference

The model strictly avoids coplanar same-direction overlaps (the main cause of z-fighting) and keeps
at least 5 mm between mating surfaces. Press **Run self-check** in the UI for the full report:

| Metric | This build | Meaning |
|---|---|---|
| Coplanar same-direction overlap | **0** | 2 cm² threshold, no overlapping faces, no z-fighting |
| Smallest clearance | **46.6 mm** | Minimum over solar arrays / labs / panel swings |
| Depth precision vs clearance | 10.73 mm @300 m < 46.6 mm | No depth conflicts at long range |
| External loads | **0** | `python tools/check_selfcontained.py` |

## Layout

<details>
<summary><b>Expand</b></summary>

```
tiangong-space-station/
├── build.mjs                 # esbuild bundle → dist/tiangong-viewer.html
├── serve.mjs                 # local static preview (127.0.0.1:8765)
├── src/
│   ├── main.js               # scene assembly, render loop, export entry points
│   ├── params.js             # ★ all parameters + S1–S36 sources + estimate list
│   ├── station.js            # coordinate system and station layout
│   ├── geo.js                # sphere panels, cones, rings, panel geometry
│   ├── materials.js          # materials (fully procedural, no external textures)
│   ├── textures.js           # procedural textures (MLI / solar array / flag / logos)
│   ├── audit.js              # coplanar overlap detection + interference self-check
│   ├── clearance.js          # analytic envelopes, opening-angle convergence
│   ├── ui.js                 # side panel, annotations, source list
│   └── parts/
│       ├── tianhe.js         # Tianhe core module + node module
│       ├── lab.js            # Wentian / Mengtian labs
│       └── common.js         # hull rings, racks, docking mechanisms, wings, arms, antennas
├── tools/
│   ├── check_selfcontained.py # single-file self-containment check (expects 0 external loads)
│   ├── fetch_verify.sh        # download public reference imagery
│   ├── fetch_commons.sh       # download Wikimedia Commons launch / museum photos
│   ├── crop_ref.py            # zoom into reference images
│   └── tiangong-viewer.service# systemd unit (static file server)
├── dist/tiangong-viewer.html  # ★ build output: the single-file viewer
└── docs/preview.png
```

</details>

## Deploying to a server (optional)

<details>
<summary><b>Expand</b></summary>

A systemd unit is included; it serves the folder with the Python standard library, no nginx needed:

```bash
sudo install -d -m 0755 /opt/tiangong-viewer
sudo install -m 0644 dist/tiangong-viewer.html /opt/tiangong-viewer/tiangong-viewer.html
sudo ln -sfn tiangong-viewer.html /opt/tiangong-viewer/index.html
sudo install -m 0644 tools/tiangong-viewer.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now tiangong-viewer
sudo firewall-cmd --add-port=8088/tcp --permanent && sudo firewall-cmd --reload
```

To update the model, overwrite the file — the static server reads from disk per request, no restart
needed:

```bash
scp dist/tiangong-viewer.html user@host:/opt/tiangong-viewer/tiangong-viewer.html
```

</details>

## Verification material

<details>
<summary><b>Expand</b></summary>

The geometry is not guessed: every shape without an official drawing was checked against real
photographs.

```bash
bash tools/fetch_verify.sh      # official structure art / real photos → refs-verify/
bash tools/fetch_commons.sh     # Wikimedia Commons: pre-launch photos, 1:1 museum mock-up
```

Images stay in the local `refs-verify/` folder (gitignored) and are **not redistributed** by this
repository; they remain the property of their respective owners.

</details>

## Disclaimer

- This is an **illustrative / educational model** rebuilt from public material (official renders,
  real photographs, published descriptions) — not an official model. Dimensions and layout carry
  errors and must not be used for engineering purposes.
- "Tiangong" and related names and marks belong to their respective owners; this project is not
  affiliated with any space agency.
- The repository ships no third-party imagery; every texture in the viewer is generated
  procedurally at runtime.

## License

Code is released under the [MIT License](LICENSE). three.js, bundled into the build output, is MIT
as well — see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
