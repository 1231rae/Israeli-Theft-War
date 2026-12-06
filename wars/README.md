# Creating a New War

This folder holds self-contained war content for **Israeli Theft Wars**. Each war lives in its own directory and can be added without changing or deleting existing game files.

The starter layout is `wars/new-war/`. Duplicate it, rename the folder to a short slug, and update `war.json`.

The playable Jerry prologue and Tom's 25-mission arc currently live in `index.html`; this folder is the template for moving future wars into data files without touching the root game.

## Directory structure

```
wars/
  README.md                 this guide
  new-war/                  template war (copy this)
    README.md               per-war notes
    war.json                metadata and pointers
    data/
      missions.json         mission definitions
      npcs.json             characters and placement
      dialogue.json         static dialogue fallback
    scripts/
      war.js                war loader / hooks
    assets/
      models/               .glb / .gltf
      textures/             .png / .jpg / .webp
      audio/                .ogg / .mp3
```

## Steps to add a war

1. Copy `wars/new-war/` to `wars/<your-war-slug>/`.
2. Set a unique `id` in `war.json` (lowercase, hyphens, no spaces).
3. Fill `data/missions.json`, `data/npcs.json`, and `data/dialogue.json`.
4. Drop models, textures, and audio into the matching `assets/` folders.
5. Wire the war into the game only where needed (see Integration).
6. Run the QA checklist before shipping.

Do not rename or delete files that the game already loads from the project root.

## war.json fields

| Field | Meaning |
| --- | --- |
| `id` | Unique slug for the war |
| `title` | Display name |
| `version` | Semver, e.g. `0.1.0` |
| `entry` | Script loaded with the war |
| `start` | Spawn district, position, time, weather |
| `missions` / `npcs` / `dialogue` | Relative data paths |
| `requirements` | Visual style, ragdoll, jiggle physics, responsive targets |

## Story and tone

- **Protagonist:** Tom — half-Israeli, half-American, raised in Italy, dumped in Israel. He wants millions and a one-way ticket back to the US.
- **Opening cutscene:** a one-minute 3D scene set two years earlier during the SSQ orange heist in South Tel Aviv (red bandanas). Jerry, Tom's father, and his suited crew hold hostages at gunpoint in SSQ territory. Jerry dies when a stolen Ben Gurion plane kamikazes the crew. There are no playable Jerry missions; the game starts with Tom's Mission 1 bank score.
- **Antagonists:** SSQ (red bandanas, South Tel Aviv) and KMS (blue bandanas, West Rehovot). KMS replaced the old Ballas crew.
- **Tone:** GTA-style mature comedy. Heavy swearing, no slurs, no sexual content. English to Tom, Hebrew between NPCs, English subtitles with translations.
- **Mission arc:** missions 1-4 are the bank score, KMS gangs, the stolen plane to Tel Aviv, and Jerusalem bonding with David and Amir. Missions 5-25 escalate through taxi chaos, gang payback, port, market, airport, and hill jobs, ending with SSQ revenge and the final Bank Leumi score.
- **Dialogue:** mission `sub` lines show as on-screen subtitles; ambient NPC-to-NPC Hebrew banter uses the subtitle bar. Keep lines to one or two punches.

## Visual direction: GTA 6 look

Aim for a modern, grounded, sun-lit city — not photorealistic, but cohesive and cinematic. Target the existing renderer (three.js) and keep frame rate stable.

- **Lighting:** one strong sun with real-time shadows, cool sky bounce, warm practical lights. Reuse the game's day/night cycle and vehicle lights instead of adding new light rigs per war.
- **Materials:** varied roughness, subtle normal maps, wet-look roads after rain flags, tinted glass. Avoid flat untextured primitives.
- **Color:** saturated neon signs against muted concrete and greenery. Keep a clear color script per district (day vs night).
- **Atmosphere:** light fog, haze, bloom, vignette, subtle motion on foliage and flags. Keep effects optional on low-end devices.
- **Camera:** slightly low FOV, shallow depth for cutscenes, smooth follow in gameplay. Do not hijack the camera during combat unless the mission calls for it.
- **Density:** parked cars, pedestrians, props, and storefront detail sell the look more than shader tricks.

### Visual QA

- [ ] War reads clearly in day, sunset, and night.
- [ ] Shadows and lights do not flicker or pop.
- [ ] Materials load with no missing-texture magenta.
- [ ] Holds frame rate on the weakest target device.

## Character physics: ragdoll and jiggle

The base game already has a ragdoll system in `index.html` (search for `// ---- Ragdoll`). Reuse it; do not build a second physics stack.

**Ragdoll**
- Trigger on unarmed melee (`R`), vehicle impacts, and scripted falls.
- Keep joint limits and spring stiffness consistent with the existing body so characters do not stretch.
- Blend from animation to ragdoll over a short window, then blend back on recovery.
- Cap active ragdolls per scene and disable them off-screen.
- Ragdolls must not fall through the floor or jitter; test on slopes and stairs.

**Jiggle / secondary motion**
- Apply to hair, clothing, and soft props — keep it subtle and plausible, not exaggerated.
- Drive it with damped springs tied to velocity, and expose amplitude/frequency/damping as tunables.
- Fade the effect with distance and disable it when the character is a ragdoll.
- Test at 30 and 60 fps; the motion must look identical, not speed-dependent.

## Atmosphere baseline

- Warm key light, cool sky fill, ACES tone mapping, exposure around 1.18.
- Fog starts near 105 m and fades by 560 m for depth; match fog color to the sky.
- Low-opacity drifting dust motes sell sunlit haze without hiding the action.
- Day/night palette: deep blue night, orange sunset, bright blue day.
- Keep effects optional on low-end phones; never trade frame rate for fog.

### Physics QA

- [ ] Ragdoll on unarmed `R` and on vehicle impact looks natural.
- [ ] No stretching, floor clipping, or endless jitter.
- [ ] Jiggle is subtle, stable, and frame-rate independent.
- [ ] Physics budget stays within the frame target.

## Responsive UI: mobile and console

The game already ships responsive rules in `index.html` (search for `@media (max-width:700px)` and the `#tutorial` block). New UI must follow them.

- Use `clamp()` for type and spacing; use `dvh` for heights.
- Respect safe areas: `env(safe-area-inset-*)`.
- Never fix the tutorial or panels to full screen on phones. On phones the tutorial docks as a compact card (max ~38dvh) over a transparent backdrop; it must not dim or block the whole screen.
- The tutorial picks the touch variant on coarse pointers, `ontouchstart`, or `navigator.maxTouchPoints > 0`.
- The desktop tutorial must not overlay the whole phone screen; use the touch variant of the steps and the compact layout.
- Console: keep focus outlines, readable distances, and pad button hints from the existing pad layout.
- Test in portrait and landscape at 360x640, 390x844, 768x1024, and 1280x720.

### Responsive QA

- [ ] Tutorial fits on phone in portrait and landscape without covering everything.
- [ ] Touch controls do not overlap HUD, phone, or dialogue.
- [ ] Pad prompts match the actual bindings.
- [ ] No horizontal scroll or clipped text at any tested size.

## Online mode

- `server.js` serves the game and exposes WebSocket `/ws`; `online.js` in the project root handles the client.
- Accounts, per-account story saves, and server-side NPC AI chat are handled by the server. Sessions last until the server restarts.
- Remote players sync about 8 times per second and show a floating username tag.
- To test: `npm install`, optionally set `GEMINI_KEY`, `npm start`, open the game, sign in, then Join Online from the pause menu.
- This is a private-network prototype. Do not expose it to the public internet as-is.

## Integration

- Content is data-first; load it from `scripts/war.js` or the game's existing mission loader.
- Do not edit root `server.js` unless the war needs new endpoints.
- Online play uses `online.js`; keep war state local unless syncing is explicitly required.
- Keep the war's IDs unique so they do not collide with the base tutorial mission.

## Safety rules

- Only add files under `wars/`. Do not overwrite or delete existing project files.
- Back up runtime data (`data/accounts.json`, `data/saves/`) before testing online features.
- Never place API keys in war files or client scripts; the server reads `GEMINI_KEY` from the environment.

## Final checklist

- [ ] Unique `id`, valid JSON, no broken asset paths.
- [ ] Visual, physics, and responsive QA passed.
- [ ] Missions can start, complete, and fail cleanly.
- [ ] No regressions to the base tutorial or free roam.
