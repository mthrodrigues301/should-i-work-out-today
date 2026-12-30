# Should I Work Out Today?

> A multilingual motivational website that always gives you one answer: **yes, you should work out today.**

**Should I Work Out Today?** gives you a quick push whenever motivation is low. Click the button or press the space bar to get another reason to train.

The project is inspired by the simple and playful concept behind [shouldideploy.today](https://shouldideploy.today), reimagined for fitness with an original visual identity, multilingual motivational messages, and shareable Story cards.

## Features

- A new motivational message on every click
- Keyboard interaction with the space bar
- Light and dark themes
- Language preference saved in the browser
- Browser-language detection on the first visit
- Indexable language URLs such as `/pt`, `/en`, and `/ja`
- Responsive layout for mobile and desktop
- Optional interaction sound
- Opt-in motivational push notifications at 08:00 and 18:00 local time
- Native mobile sharing when supported
- Automatic 1080 × 1920 image generation for Instagram Stories, WhatsApp, and other platforms
- Story card, transparent PNG, and text-only sharing modes
- No frontend framework
- Privacy-first, consent-gated analytics and performance monitoring

## Languages

The complete interface and motivational message collection are available in:

| Language | Code |
| --- | --- |
| Portuguese | `pt` |
| English | `en` |
| Spanish | `es` |
| German | `de` |
| Italian | `it` |
| French | `fr` |
| Japanese | `ja` |
| Korean | `ko` |
| Simplified Chinese | `zh` |

The selected language and theme are stored locally and restored on the next visit.
Opening the root domain automatically selects the closest supported browser language. A language chosen manually is reflected in the URL and takes priority on future visits.

## Getting started

Clone the repository:

```bash
git clone git@github.com:mthrodrigues301/should-i-work-out-today.git
cd should-i-work-out-today
```

Install the dependencies and run a local static server:

```bash
npm install
npm start
```

Then visit [http://localhost:3000](http://localhost:3000).

## How it works

Each language lives in its own file inside `src/locales/`. The application loads the translations, randomly selects one of 50 messages in the active language, and avoids showing the same one twice in a row.

The sharing feature draws the current answer, label, message, and attribution onto an HTML canvas. On compatible mobile browsers, the generated PNG is passed to the native share menu. On unsupported browsers, the image is downloaded instead.

> Native sharing works best when the website is served over HTTPS. Browsers may restrict it when `index.html` is opened through a local `file://` URL.

## Add a translation

1. Add a new option to the language selector in `src/index.html`.
2. Create the matching translation file inside `src/locales/`, using an existing locale as a template.
3. Translate the interface labels, feedback messages, main “yes” answer, and motivational messages.
4. Test the regular layout and the generated Story image with both themes.

## Project structure

```text
.
├── src/                 # Application source code
│   ├── index.html       # Page template, metadata, and accessibility
│   ├── privacy.html     # Privacy policy
│   ├── language-redirect.html
│   ├── styles/          # Responsive design, animations, and themes
│   ├── scripts/         # Interactions and consent-gated analytics
│   ├── locales/         # One translation file per language
│   └── assets/          # Source files transformed during the build
├── public/              # Static files copied directly to production
│   ├── assets/          # Public brand assets and favicon
│   ├── manifest.webmanifest
│   ├── robots.txt
│   └── sitemap.xml
├── scripts/build.mjs    # Generates the production site in dist/
├── dist/                # Generated output (not committed)
├── vercel.json         # Vercel build, routing, and security headers
└── README.md
```

## Deployment

This static website is configured for Vercel through `vercel.json`, including localized pre-rendering, clean URLs, security headers, and production redirects.

The Open Graph PNG is generated from `src/assets/og-image.svg` during the build and is intentionally not committed to the repository.

Import the repository into Vercel and keep the framework preset as **Other**. Vercel reads the build and output settings from `vercel.json`. The production domain used by canonical URLs, social metadata, `robots.txt`, and the sitemap is [shouldiworkout.today](https://shouldiworkout.today).

### Motivational notifications

Web Push is sent at 08:00 and 18:00 in each subscriber's local time zone. The dispatcher uses the same 50-message catalog as the website for the subscriber's selected language and cycles through every message before repeating. Separate daily Vercel Cron entries cover all UTC hours while remaining compatible with the Hobby plan's once-per-day minimum interval per job. Configure an Upstash Redis database and copy `.env.example` to `.env.local` for local development. Generate VAPID keys with `npx web-push generate-vapid-keys` and add all six variables to the Vercel project.

On iPhone and iPad, Web Push requires iOS/iPadOS 16.4 or newer and the website must first be added to the Home Screen. Notification permission is requested only after the visitor presses the daily reminder button.

> Vercel's Hobby plan is intended for non-commercial personal use. Review the current Vercel plan terms before enabling advertising, affiliate links, sponsorships, or paid features.

## SEO

- Localized URLs and `hreflang` annotations for all nine languages
- Unique titles and descriptions for each language
- Canonical URLs
- Open Graph and X/Twitter social cards
- `WebSite` structured data
- XML sitemap and `robots.txt`
- Semantic HTML and responsive design
- Pre-rendered HTML for every supported language
- Consent-gated Vercel Web Analytics and Speed Insights

Before collecting traffic or performance data, enable **Web Analytics** and **Speed Insights** in the Vercel project dashboard and deploy the site again. The application only injects these services after the visitor grants Analytics consent. Advertising integrations remain disabled and must use the existing `data-consent="ads"` mechanism.

## Credits

- Concept inspired by [baires/shouldideploy](https://github.com/baires/shouldideploy)
- Designed and developed by [Matheus Rodrigues](https://github.com/mthrodrigues301)

## Contributing

Suggestions, translation improvements, and new motivational messages are welcome. Open an issue or submit a pull request with your proposal.

## License

The original source code is available under the [MIT License](LICENSE). Third-party names, quotations, film references, and attributed material are excluded from that license and remain the property of their respective rights holders. See [NOTICE](NOTICE) for details.

## Local workout integration preview

The `codex/integrate-meu-treino` branch adds `/my-workout/`, the workout executor, to the motivational site. Completion writes a local dated session summary shared with the weekly check-in; manual check-ins remain independent and do not invent exercise data. Both views must be opened in the same browser/storage context. No account or cloud synchronization is added.

The existing root service worker retains its push handlers and caches workout assets for offline execution. The executor remains in Portuguese. Its Story includes workout name, elapsed time, a motivational line and the site attribution.

To migrate an existing routine, export JSON from the old Meu Treino and import it in `/my-workout/`. This transfers the plan only, not previous sessions. The old production app is unchanged.

Validation: `npm test` and `npm run build`; local browser flow from motivation to training completion to weekly attendance. No deployment or push is required for the preview.

### Local training history

The workout menu includes **Histórico**. Completed sessions save the completion date, total time, workout title, and a snapshot of the exercises and completed sets. The “Não vou treinar” action is only available for the current day and requires a reason; it records an absence for that calendar date. The history is local to the browser, supports no cloud syncing, and preserves one final status per date: a subsequent completed workout replaces an earlier absence on the same day, and an absence never replaces a workout. Each set can record load and reps; the history page shows the best load per workout. **Menu → Backup** saves and restores all local training data in one file (push tokens and consent are excluded; history is merged on restore).

### Expiry push reminders (branch only)

Opt-in from `/my-workout/`. The browser sends only unique expiry dates, timezone and push subscription to `/api/notifications/expiry`. A random 256-bit device capability token authorizes replacement/deletion; only its hash is stored server-side. There is no account sync. Schedule renewals need network access; failure is visible and retries on foreground/online. Do not clear browser data before disabling a reminder. Records retire after 120 days without updates.

The existing authenticated hourly `/api/notifications/send` cron also dispatches expiry reminders at 08:00 in the stored timezone, after the final valid day. One notification covers pending dates; successful dates are deduplicated, transient failures retry the following morning, 404/410 subscriptions are removed. Redis claims prevent concurrent sends; CAS prevents overwriting a renewal during delivery. Delivery is best effort, not exactly-once if the provider accepts a push and persistence subsequently fails. The OS may delay display. Daily motivation and expiry preferences are separate, sharing the browser subscription without unsubscribing each other.

Use the existing VAPID, Redis and CRON_SECRET environment configuration. No secrets or production services were accessed in this implementation. The static localhost preview deliberately does not request permission or send real pushes. `npm test` uses fake Redis and push delivery to exercise dispatch, retries, renewal, validation and opt-out. Actual closed-app iPhone/Android delivery remains to be validated on an authorized HTTPS deployment. iPhone requires installation on the Home Screen and notification permission.
