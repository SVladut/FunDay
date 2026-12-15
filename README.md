# Diana Quest

A Romanian-language, mobile-first planner for Diana. It runs in Safari on iPhone at [Diana Quest on GitHub Pages](https://svladut.github.io/FunDay/). Opening the link is enough. An optional Home Screen shortcut uses the same web app.

## Run locally

Use Node.js 22.18 or newer. CI uses Node.js 24.

```sh
npm ci
npm run dev
npm run lint
npm run type-check
npm test
npm run validate:content
npm run build
npm run preview
```

The development server serves the source without an active service worker. For offline and updates, use the production preview or an HTTPS static host. The first successful online visit caches the app shell, illustrations, and fonts.

## Project layout

| Location | Purpose |
| --- | --- |
| `src/domain/` | Bucharest calendar, logging, quest progress, versioned saves, and reward rules |
| `src/content/game.ts` | XP per action, levels, combo, rarity weights, and default knobs |
| `src/content/strings.ts` | Navigation, guest season messages, behavior and appearance labels |
| `src/content/seasons/` | Registry, season definitions, copy, and runtime validation schema |
| `src/ui/` | Screens, settings, SVG art, and service worker update prompt |
| `scripts/` | Content validation and revisioned offline cache generation |
| `tests/` | Domain tests and browser release checks |

Change XP values and thresholds in `src/content/game.ts`. Edit narrative and boss loot in each season definition. The Romanian screen copy lives with the corresponding UI components, and shared labels are in `src/content/strings.ts`. Change the name in `APP_NAME`, the HTML metadata and the manifest. Swap the companion vector and palettes in `src/ui/art.tsx` while keeping the style, color, equipment, and mood props. Replace the matching icons under `public/icons/` for a new app icon.

## Release and seasons

GitHub Pages is configured to use GitHub Actions. Changes pushed to `main` run lint, type-checking, the tests, content validation, and an optimized build before deployment. Another static provider can run `npm run build` and publish `dist` over HTTPS. Keep the same public origin and path scope for service worker updates. Do not let a CDN cache `sw.js` beyond revalidation.

The date engine selects the active season on startup and as the app runs. Pre-season begins December 15, 2026. Season 1 starts January 1, 2027 at midnight in Bucharest and ends after January 21. Season 2’s January 22 date is a schedule placeholder. See the [season guide](docs/HOW_TO_ADD_A_SEASON.md) and [copyable template](docs/season-template.ts).

## Data and assumptions

- The website is publicly reachable. It ships only starter content and keeps activity, notes, and settings in browser storage. Each browser context has its own progress. Use the same context consistently, and export JSON before clearing website data, moving devices, or switching between Safari and a Home Screen shortcut. A shortcut is optional.
- The first visit asks for a companion, then starts the guided tour. The tour saves its current step, can be skipped, and can be replayed from Settings. The demos never log an action or award XP.
- Sample tasks recur each day. Newly created tasks are one-offs unless marked daily. One logged action is enough to count as a day of activity. The weekly rhythm is a three-day target, with one optional day covered by a freeze. Gentle mode protects that week when there is a logged action.
- Scrolling minutes are self-reported. A full 25-minute sprint grants credit even during practice mode. For cross-app limits, Diana can pair the website with iOS Screen Time or Android Digital Wellbeing.
- A comeback greeting appears after three calendar days without a visit. The next eligible logged action earns the reserved chest, subject to the daily limit. Practice sprints earn reduced XP. Active and between-season sprints can earn chests.
- The reading target divides remaining pages across seven days from the book's start. The exam target uses the configured total question count and date. The sample book and mock exam are demo content. The demo exam score is shown in the chart and excluded from boss progress.
- Week summaries and Scrollzilla use Monday-based local weeks. Season-specific quest weeks count seven days from the date the season starts. Wind-down lasts from the chosen local time through 05:00 and can be disabled. Browsers without vibration still offer the rest of the feedback.
- The journal starts with weight hidden and awards XP for logged behaviors. If Diana wants help with body-related goals, a qualified professional can help.

## Release checks

- [x] Pre-season onboarding, practice, and XP carryover are covered by the browser and domain checks.
- [x] Season 1 activates automatically at Bucharest midnight on January 1, 2027. Tests cover late opening and the gap before the next definition.
- [x] The content validator checks the complete Season 1 and the Season 2 placeholder on every build.
- [x] The production app opens offline after an online visit.
- [x] An accepted service worker update reloads the app and preserves saved progress.

To repeat browser checks, install a Chromium browser or use an existing Microsoft Edge installation, then run `npm run test:browser` after building. You can point `DIANA_BROWSER` to the browser executable.

## Next steps

- Test a week of Diana's own tasks and tune the balance using her weekly review notes.
- Prepare Season 2 using the content guide before January 22.
- Keep any future local reminders opt-in and within a user-chosen window. The save already reserves an extension field for reminder windows and optional shared presence.
