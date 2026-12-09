ISRAELI THEFT WARS — ONLINE PACKAGE

The Online pause tab supports username/password accounts, connects signed-in players to the same session, routes NPC conversations through the server to Gemini, and includes Save Story Mode / Load Story Mode. Account passwords are salted and hashed with scrypt. Account records are stored in data/accounts.json; story saves are separate per account under data/saves/. Sessions last until the server restarts.\n\nThird-party sign-in (phone verification, Google, Facebook, or Apple) is not configured. Each needs its own developer account, app credentials, redirect URLs, and provider-specific settings. Do not collect or store provider passwords yourself; use the provider's OAuth/OpenID flow.

The online mode is a small prototype for trusted players on a private network. It has no accounts, moderation, or public-server security. Do not expose it to the public internet as-is. Never put your API key in the game HTML; the server reads GEMINI_KEY from the environment.

Visual quality: the game uses real-time shadows, dynamic day/night lighting, vehicle lights, and atmospheric effects. Performance depends on the device and browser; the city is a stylized game world, not photorealistic imagery.


==================== UPGRADE NOTES ====================
ROOT-CAUSE FIX  "can't press the Press-Any-Key screen"
  The original index.html crashed on load (car() used g.hl / g.gl without creating them), so the game
  never became "ready" and the input router swallowed every key/click. Fixed, and the router can no longer
  block input. A visible error banner now shows if the script ever crashes again.
  Boot flow: PRESS ANY KEY (real button) -> Jerry prologue (audio + speech allowed) -> logos -> START (real button).

New files (loaded after the main script, all plain JS, no build step):
  itw-combat.js  punching remake, ragdoll, get-up animation
  itw-voice.js   TTS voices, lip-sync, cutscenes for all 25 missions
  itw-phone.js   iMitzPhone + 10 apps, pins, purple GPS route

COMBAT
  - Every punch/kick makes the attacker LUNGE forward and LAUNCHES the victim (player or NPC).
  - Ragdoll is pure physics, nothing animated on top of it.
  - After ~2.2 s lying down + a 0.95 s "getting up" animation (push-up/sit-up -> squat -> stand) you are up again
    (~3 s total). 1.1 s of grace after standing so nobody can stun-lock you.

CUTSCENES + VOICE
  - Each of the 25 missions has its own animated cutscene: themed set, actors that walk in, gestures, camera shots.
  - Click / tap / Space = next line, Esc or SKIP = skip all. JobBoard can replay any briefing.
  - Voices use the browser's text-to-speech (different pitch/rate/gender per character, Hebrew lines are spoken in
    Hebrew if your device has a he-IL voice). If no voices exist, a built-in formant voice speaks instead.
  - Lip-sync: the speaker's mouth follows the letters being spoken (word-boundary events re-sync it).

iMitzPhone  (open with Arrow Up / the phone button)
  Kav  Tzomet  Shuk  LevPay  Yalla Ride  Carmel FM  Boker News  NightOwl  SnapTel  JobBoard
  Tom holds the phone (look / ear during calls / camera pose).
  Pins:  PURPLE = GPS destination + the route line (also drawn in the 3D world)
         YELLOW = missions     BLUE = people
  Press M (or tap the minimap) for the big map: click ANYWHERE to drop a pin, choose pin type at the top.
  The pause-menu map and the Tzomet app work the same way. Right-click clears the GPS.
  Yalla Ride: a real cab comes to you, then drives you along the purple route (touch W/A/S/D to take over).
  Carmel FM: 5 stations, press V in a car to change station.
