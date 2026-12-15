# Add a season

Season 1 is active from January 1 through January 21, 2027, in Europe/Bucharest. The Season 2 registry placeholder starts on January 22. It drives the countdown until a complete definition replaces it.

1. Copy [season-template.ts](season-template.ts) to `frontend/src/content/seasons/season-02.ts`. Adjust the schema imports to `./schema.ts` and give the export a season-specific name.
2. Set the ID to `season-02` and choose the first and last local calendar dates. Both dates are inclusive. January 22 through February 11, 2027 gives Season 2 exactly 21 days.
3. Give every quest, chapter, achievement, and cosmetic a unique ID prefixed with `s02-`. Write the visible copy in Romanian. Fill 21 daily templates, three weekly quests for each of the three weeks, three level-gated chapters per campaign, six achievements, 25 cosmetics across four rarities, and eight distinct messages per situation. Give the ending at least two ways to unlock.
4. Choose light and dark palette tokens, the boss skin and HP parameters, and the seasonal chest additions. Use only same-rarity cosmetic IDs in the matching loot table. Cosmetics do not expire. Keep published season files and IDs in the registry so old inventory retains its original names and artwork.
5. Import your definition into `frontend/src/content/seasons/index.ts` and replace the placeholder with it. Add a dated placeholder after it if you know the next start date. Definitions are chosen by date at runtime.
6. Run `npm run validate:content`, `npm run type-check`, `npm test`, and `npm run build`. Preview the build with `npm run preview`. Open Settings, enable the test tools, and inspect the day before launch, day 1, the last day, and the next day. Check a previously owned item and the update prompt.
7. Push to `main` to validate and publish to GitHub Pages. Publish before the launch date to let clients download the definition ahead of time. Bucharest midnight activates a cached season automatically.

If a schema change is necessary for new mechanics, add a versioned save migration and a preservation test. Content-only seasons can use the existing save version and engine.
