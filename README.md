# BSWorld

BSWorld is a React single-page application for discovering, sharing, and downloading BombSquad content. It uses Vite for development/build tooling and Supabase for authentication and data.

## Requirements

- Node.js 20.19+ or 22.12+
- A Supabase project with the application tables configured

## Local development

1. Install dependencies:

   ```sh
   npm install
   ```

2. Create a `.env` file in the project root and set the public Supabase project URL and anon key:

   ```dotenv
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```

   Never put a Supabase `service_role` key in a `VITE_` variable or in client-side code.

3. Start the development server:

   ```sh
   npm run dev
   ```

## Supabase setup

The application expects its Supabase tables and authentication providers to be configured before use. In the Supabase SQL Editor, apply the SQL files against a project that has the required base tables, in this order:

1. `add_social_columns.sql`
2. `migrations/add_parent_id_to_content.sql`
3. `migrations/content_security_rls.sql`
4. `migrations/social_security_rls.sql`
5. `migrations/public_catalog_performance.sql` adds the read-only catalog search and statistics views.
6. `migrations/follow_publications.sql` enables notifications for followers when a mod becomes public for the first time.
7. `migrations/download_count_concurrency.sql` keeps download counters consistent during concurrent content edits and downloads.
8. `migrations/user_email_privacy.sql` restricts profile reads to public fields for anonymous and authenticated clients, keeping email addresses out of Data API queries.
9. `migrations/mod_game_version_filters.sql` adds indexed read-only catalog queries for the game versions declared in mod download labels.
10. `migrations/mod_collections.sql` adds public user collections of existing mods and owner-only transactional publication, editing and deletion.
11. `migrations/mod_collection_append.sql` lets collection owners append a public mod atomically from its card or detail page.
12. `migrations/mod_collection_sections.sql` enables owner-only edits of individual collection sections with concurrent-update checks.
13. `migrations/content_reports.sql` enables authenticated content reports and administrator-only review.
14. `migrations/collection_reports.sql` extends the existing report queue to collections and keeps moderation history for deleted collections.
15. `migrations/collection_engagement.sql` adds collection views, account-specific likes and atomic counters.
16. `migrations/collection_profile_likes.sql` exposes liked collections in public profiles through dedicated, read-only queries.
17. `migrations/collection_profile_stats.sql` aggregates views and likes on collections published by each profile owner.
18. `migrations/collection_timestamp_consistency.sql` preserves the original creation timestamp and advances the modification timestamp for every collection edit.
19. `migrations/server_profiles.sql` adds public descriptions, creator credits, social links and galleries keyed by the same host and port as server likes. Administrators edit profiles from the server detail page. Signed-in members can submit one pending suggestion per server. Administrators review, edit and publish or discard suggestions in **Panel Admin → Servidores**. Apply `migrations/content_image_storage.sql` for device uploads if the shared public image bucket is not configured yet.
20. `migrations/server_profile_banner.sql` enables optional server banners for direct edits and moderated suggestions. Removing a custom banner restores the default BSWorld artwork.

Deploy the frontend with explicit profile-column selections before applying `user_email_privacy.sql` to an existing project. To verify it, use an anonymous or authenticated client to query `users(id, username, avatar)`, which should succeed, and `users(email)`, which should return a permission error. The email of a signed-in account remains available through Supabase Auth.

Configure the Google, GitHub and Discord authentication providers in the Supabase dashboard. In Authentication > URL Configuration, set the Site URL to `https://bombsquadmods.netlify.app` and allow `https://bombsquadmods.netlify.app/**` for production and `http://localhost:5173/**` for local development. OAuth returns users to the page they were visiting before signing in. The frontend uses Supabase's anon key; row-level security policies must remain enabled for protected data.

Each OAuth provider must register the callback URL supplied by Supabase, `https://<project-ref>.supabase.co/auth/v1/callback`. The Discord Developer Portal requires an exact match in OAuth2 > Redirects and the same application's client ID and secret in Supabase. Keep the client secret in Supabase's provider settings.

### Achievement milestones

For projects with 100 achievements, apply steps 10–12 below in order. The lowest target pays 200 points. Each distinct higher target adds 40 points across the catalog. Equal targets share a reward.

The catch-up migration credits only the positive difference for earlier claims. It preserves the original amount in `points_before_increase`, keeps the original claim date and records the adjustment in `increased_at`. The balance and the claimed card both use the updated total. Running the migration again skips adjusted claims. Frame purchases and PayPal orders are unchanged.

For projects with 98 achievements, run `migrations/achievement_account_age.sql` to reach 100. The two new milestones unlock on the first profile visit after 7 and 30 full days from the account's original Supabase Auth registration time.

For projects with the 80 original achievements, run `migrations/achievement_goals.sql` in the Supabase SQL Editor. It lowers the activity targets and adds two goals to each of the nine activity categories, for 98 achievements including the one-time welcome award. Projects with only 50 achievements should first apply `migrations/achievement_milestones.sql`.

The profile and activity triggers check existing progress automatically. Award IDs and tiers stay unchanged to preserve earned achievements and point claims. Read the threshold from `target` because older IDs retain their original numeric suffix.

For a fresh installation, apply the achievement migrations in this order after setting up the catalog, collections, follows, notifications, and username history.

1. `migrations/user_achievements.sql`
2. `migrations/expand_user_achievements.sql`
3. `migrations/automatic_user_achievements.sql`
4. `migrations/achievement_notifications.sql`
5. `migrations/achievement_toasts.sql`
6. `migrations/achievement_rewards_shop.sql`
7. `migrations/achievement_milestones.sql`
8. `migrations/achievement_goals.sql`
9. `migrations/achievement_account_age.sql`
10. `migrations/achievement_progressive_points.sql`
11. `migrations/achievement_reward_increase.sql`
12. `migrations/achievement_reward_catchup.sql`

## Available commands

- `npm run dev` — start Vite in development mode
- `npm run build` — create a production build in `dist/`
- `npm run preview` — serve the production build locally
- `npm run lint` — run ESLint

The host must serve `index.html` for unknown paths so React Router can handle direct links; the included `public/_redirects` file provides this fallback on Netlify.
