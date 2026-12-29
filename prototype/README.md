# The prototype

The first Canopy, built in two days at the AI4Good Hackathon at TUM in June 2026. It is kept here for reference. The new app is built in `api/` and `web/`. When the new app can do the same, this folder goes.

## Worth taking over

- **Tables:** `supabase/migrations/` has `orgs`, `dashboard_layouts`, `inbox_items`, `news_items`, `funding_opportunities`, `documents`, and the tables for the Gmail connection.
- **News:** the functions `refresh-news`, `analyze-news` and `news-digest`.
- **Funding:** the functions `refresh-funding` and `analyze-funding`.
- **Documents:** the functions `translate-document` and `document-upload`.
- **Email:** the functions `gmail-auth`, `gmail-sync` and `classify-inbox-item`.
- **Assistant:** the function `bedrock-chat`.

## Known limits

- One person per NGO. Row-level security checks `orgs.admin_user_id = auth.uid()`.
- The pages for tickets and connections keep their data only in the browser.
- `src/data/items.ts` still holds example data for older parts.

## Start it

```bash
cd prototype
npm install
cp .env.example .env   # fill in your own Supabase project
npm run dev
```

Then open http://localhost:8080. The pages need a Supabase project with the migrations, `supabase/seed.sql` and the accounts from `supabase/demo-users.md`.

Keys for OpenAI, AWS and Gmail belong into the secrets of the Supabase functions, never into a `VITE_` variable and never into the project.

Built with Vite, React, TypeScript, Tailwind CSS, TanStack Start and Supabase.
