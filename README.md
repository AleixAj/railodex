# Railodex

Web app for cataloguing model railway collections: locomotives, coaches and wagons in full detail. The web comes first (Next.js); the mobile app (Expo) comes later, sharing the same database. Data, login and photos live in Supabase.

## Setup

1. Create a free project at [supabase.com](https://supabase.com).
2. In the project's **SQL Editor**, run these files in order (it creates the tables, permissions and photo storage):
   - `supabase/migrations/20261125025818_init_coleccion.sql`
   - `supabase/migrations/20261125110913_composiciones_y_deseos.sql`
   - `supabase/migrations/20261126120000_limites_en_la_base.sql` (the database also enforces the 100-piece limit, 8 photos per piece and text sizes, so nobody can skip them by calling the API directly)
   - `supabase/migrations/20261130120000_prestamos_documentos_compartir.sql` (loans, documents, the share link, reminder settings and deleting your own account)
   - `supabase/migrations/20261130180000_catalogo_comun.sql` (the shared catalogue of models that fills itself from saved pieces)
   - `supabase/migrations/20261130210000_revision_seguridad.sql` (shared links only open the photos they show; the catalogue stops copying each piece's own name)
   - `supabase/migrations/20261201090000_demo_publica.sql` (public demo: no uploads, sharing or catalogue learning for demo visitors; deletes their accounts after a day). It also needs **Authentication → Sign In / Providers → Allow anonymous sign-ins** turned on.
3. In **Project Settings → API Keys**, copy the project URL and the _publishable_ key into `.env.local` (use `.env.example` as the template).
4. In **Authentication → URL Configuration**, add `http://localhost:3000/auth/**` to _Redirect URLs_ (it covers the confirmation email and the "forgot password" link).
5. Start it up:

   ```bash
   npm install
   npm run dev
   ```

   and open http://localhost:3000.

## Screens

| Screen              | What it does                                                                                                                                               |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Inicio              | Reminders (late loans, pre-orders arriving, locos without a service), pieces, value, breakdowns, latest additions, history, pre-orders                     |
| Colección           | Grid, list and table, with search, filters and sorting                                                                                                     |
| Ficha               | Photos, wheel arrangement, decoder and functions, loans, documents (PDF/photos), history, printable one-page sheet, "add to composition"                   |
| Añadir / Editar     | Search Railodex's shared catalogue by maker and reference (fills the form instantly); "¿Qué es?" help on tricky fields; AI fallback with Gemini (optional) |
| Composiciones       | Build trains, reorder them, totals and warnings when things don't match                                                                                    |
| Deseos y preventas  | Wish list with priority, pre-orders with deposit and date, "Ya la tengo" moves it into the collection                                                      |
| Mantenimiento       | All the history together, spending, and locos without a service in a year                                                                                  |
| Ubicaciones         | Tree of shelves and display cases, printable QR labels                                                                                                     |
| Digital             | DCC addresses (duplicates in red), decoders, locos ready to digitise                                                                                       |
| Estadísticas        | Value vs. invested, spending per year, by maker and by railway                                                                                             |
| Importar / exportar | Import CSV with preview, export to CSV (status and tags included), JSON backup, printable insurance report                                                 |
| Ajustes             | Name, text size, theme, install on the phone, read-only share link, email reminders, password, plans, delete the account                                   |

## Structure

```
src/
  app/
    login/              sign in and sign up
    auth/callback/      landing page for the confirmation email
    (app)/              everything behind login, one folder per screen
  components/
    item-wizard/        add/edit wizard: steps, fields, preview, photo upload
    shell/              sidebar and top bar
    ui.tsx              small shared pieces (buttons, badges, cards)
  lib/
    catalog.ts          every list of options (makers, scales, wheel arrangements...)
    supabase/           Supabase clients for browser, server and proxy
    csv.ts, import-row.ts, locations.ts, plan.ts ...
supabase/migrations/    database schema with per-user security (RLS)
design/                 Claude Design mockups (visual reference)
docs/                   the prompt used for the design
```

## Example collection (development only)

To see the app with a realistic collection:

1. `python scripts/demo-photos.py` downloads real, freely licensed photos of each train and accessory from Wikimedia Commons and crops them around the train. Extra gallery photos are saved as `<slug>-2.jpg`. They go to `public/demo/`, which isn't committed. The pieces themselves are written by `python scripts/demo-pieces.py`; edit that file to add or change one.
2. Open `/demo` (or Ajustes → Colección de ejemplo) and press **Cargar colección de ejemplo**. It also adds a few wishes and pre-orders from `wishes.json` , example trains from `compositions.json` and a maintenance history from `events.json` (real models; deposits and dates are made up). **Quitar la colección de ejemplo** clears it again, for example after changing the photos.

The page doesn't exist in production. Each photo's author and licence are in `src/app/(app)/demo/pieces.json` and get copied into the piece's notes (the CC licences ask for credit). Catalogue numbers, running numbers, lengths and epochs come from the makers' or dealers' product pages; prices, dates and locations are made up. Model details nobody could confirm (length, interface) are left empty rather than guessed.

## Scripts

| Command          | What it does                                    |
| ---------------- | ----------------------------------------------- |
| `npm run dev`    | Local server at http://localhost:3000           |
| `npm run build`  | Production build                                |
| `npm run check`  | Types, lint and formatting, run before a commit |
| `npm run format` | Formats every file with Prettier                |

## Going online

It runs on **Cloudflare Workers** through the OpenNext adapter (`wrangler.jsonc`, `open-next.config.ts`). `npm run preview` builds it and serves it locally exactly as Cloudflare would (put the variables in `.dev.vars`, same format as `.env.local`); `npm run deploy` publishes it from your computer.

To deploy from GitHub (Workers → Create → Import a repository):

- Build command: `npx opennextjs-cloudflare build`
- Deploy command: `npx opennextjs-cloudflare deploy`
- Non-production branch deploy command: `npx opennextjs-cloudflare upload`
- Build variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL` (they get baked into the build). Runtime secrets, like `GEMINI_API_KEY`, go in the Worker's Settings → Variables and Secrets.

The compressed Worker is about 2.8 MB; the free plan allows 3 MB, so watch that number before adding large dependencies. Next 16 runs `src/proxy.ts` in Node.js, which OpenNext supports as experimental; it was tested locally with `wrangler dev`. The daily reminder job in `vercel.json` only runs on Vercel: on Cloudflare it would need a Cron Trigger.

Set `NEXT_PUBLIC_SITE_URL` to the public address (e.g. `https://railodex.app`) so confirmation emails and QR labels point there, and add `<that address>/auth/**` to Supabase's _Redirect URLs_.

Optional extras, each switched on by its environment variables (see `.env.example`):

- **AI (fallback when a model isn't in the shared catalogue):** `GEMINI_API_KEY` from [Google AI Studio](https://aistudio.google.com). Without `GEMINI_MODEL` it uses `gemini-3-flash-preview` and falls back to `gemini-3.6-flash`. Web search (grounding) is not in the free tier, so the catalogue search relies on what the model already knows and can be wrong.
- **Email reminders:** `RESEND_API_KEY` ([Resend](https://resend.com), free tier), `REMINDERS_FROM` (a sender on a domain verified in Resend), `SUPABASE_SECRET_KEY` (Project Settings → API Keys, the _secret_ one; never expose it) and `CRON_SECRET`. On Vercel, `vercel.json` calls `/api/avisos` every morning; elsewhere, have any scheduler call it with `Authorization: Bearer <CRON_SECRET>`.

## Performance notes

- Photos are served from `/foto/...` with a fixed URL, so the browser caches them for good. Each photo is stored twice: up to 1600px for the ficha and an 800px thumbnail for lists.
- Photos come embedded in the same query as the pieces (`item_photos(path, position)`), so a page is one round of queries to Supabase.
- The session check is shared between layout and page (`cache()` in `requireUser`).

## Known limits

- Supabase returns at most 1,000 rows per query by default. Fine with the 100-piece free plan; the collection will need pagination before Pro goes unlimited.

## Still to do

- The shared catalogue only knows models someone has already saved. It learns from every new piece (model data only: no names, prices, places, notes or owner) and keeps the first answer for each field. Nobody moderates it yet, so a wrong first entry stays until someone fixes it in the database.
- The limit of 10 AI questions per person every 10 minutes is kept in the server's memory, so it resets on restarts and isn't shared between servers.
- Paid plans: the screen exists, but there's no payment yet.
- Mobile app with Expo.
- Putting it online (e.g. Vercel or Cloudflare Pages).
