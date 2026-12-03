ISRAELI THEFT WARS — ONLINE PACKAGE

The Online pause tab supports username/password accounts, connects signed-in players to the same session, routes NPC conversations through the server to Gemini, and includes Save Story Mode / Load Story Mode. Account passwords are salted and hashed with scrypt. Account records are stored in data/accounts.json; story saves are separate per account under data/saves/. Sessions last until the server restarts.\n\nThird-party sign-in (phone verification, Google, Facebook, or Apple) is not configured. Each needs its own developer account, app credentials, redirect URLs, and provider-specific settings. Do not collect or store provider passwords yourself; use the provider's OAuth/OpenID flow.

The online mode is a small prototype for trusted players on a private network. It has no accounts, moderation, or public-server security. Do not expose it to the public internet as-is. Never put your API key in the game HTML; the server reads GEMINI_KEY from the environment.

Visual quality: the game uses real-time shadows, dynamic day/night lighting, vehicle lights, and atmospheric effects. Performance depends on the device and browser; the city is a stylized game world, not photorealistic imagery.
