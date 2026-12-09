# New War Template

Copy this folder to `wars/<your-war-slug>/` and give it a unique `id` in `war.json`.

- `war.json` — metadata, story, tone, spawn, and paths.
- `data/missions.json` — mission chain. Keep ids stable.
- `data/npcs.json` — characters and placement.
- `data/dialogue.json` — static fallback lines.
- `scripts/war.js` — loader that reads the data files.
- `assets/models|textures|audio` — drop assets here.

Keep the tone and layout rules from `wars/README.md`. Do not edit root game files unless the war truly needs it.
