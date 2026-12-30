# Alizay Baking

Bakery system: admin panel, customer app and (planned) website on one Firebase project.
The full plan is in `Alizay_Baking_Master_Prompt.pdf`. The owner is not technical: explain in simple Roman Urdu.

## Rules for every stage

1. Read the existing code first. Reuse what works; do not rewrite the app or admin panel. Keep their look and wording.
2. One git branch per stage. Never push, merge, deploy, publish, delete data, change live settings or spend money without the owner's clear yes.
3. Use the Firebase emulator or a separate test project. Never use live customer data in tests.
4. Never ask for passwords or secret keys in chat. Secrets go into Secret Manager or the host's settings, never into git, the app or the website. (The Firebase web config is public by design.)
5. The server decides price, discount, delivery fee, stock, payment status, role and order source. Treat everything from a browser or phone as untrusted.
6. Every fixed bug and important feature gets an automated test. Show that the test fails without the fix.
7. Before saying "done": run the checks below. Say honestly what was not tested. Never claim "100% bug free" or "unhackable".
8. Check store policies, laws, prices and library versions on official websites, with the date.
9. No fake reviews, fake discounts, fake countdowns, bought ratings, hidden charges or misleading claims.
10. Ask only for real decisions, with a recommendation. End each stage with a short Roman Urdu report: what changed, how to check it, what the owner must do, what is next.

## Stages

Work on one stage at a time, only when the owner asks for it.

1. Safe foundation: rules tests, separate databases, automatic checks, backup plan (see `docs/`)
2. One order system: server `placeOrder`, order `source`, admin badge, filter and report
3. Customer website in `website/` (Next.js)
4. Complete the mobile app: account deletion, browsing without login, store IDs, permissions
5. Security and fraud protection
6. Payments for Pakistan (COD and advance first)
7. Pakistani features and marketing
8. Complete testing
9. Play Store and App Store
10. Launch and monitoring

## Where things are

- Admin panel: `src/` (React 19, Vite, React Query). Hosted on Vercel.
- Customer app: `customer-app/` (Expo SDK 58, React Native).
- Customer website: `website/` (Next.js, server-rendered). Prices, stock and database settings are imported from `customer-app/src`; menu data in `website/src/lib/shop.js`, browser code in `website/src/lib/client`. Guide and go-live: `docs/WEBSITE.md`. `npm --prefix website run dev` opens it on port 3200.
- Launch order, way back, alerts: `docs/GO_LIVE.md`; daily, weekly and monthly work, 30-day review: `docs/ROUTINE.md`; printable guides: `docs/Owner_Guide.pdf`, `docs/Staff_Guide.pdf` (made from the `.html` files). The check every 15 minutes: `functions/watch.js`, shown by `src/components/SystemCheck.jsx`.
- App builds, store IDs, push, links and the checklist for real phones: `docs/MOBILE_APP.md`. Pages that need an account are wrapped in `needsLogin` (`customer-app/src/components/LoginPrompt.js`).
- Account deletion: `functions/account.js`. Error reports: `functions/problems.js`. Pausing the app or forcing an update: `settings/app`, read by `AppGate.js`.
- Cloud Functions: `functions/`. Database rules: `firestore.rules`.
- Orders: made only in `functions/orders.js` (`placeOrder`, `requestCustomOrder`). Number, source, history and roll-out: `docs/ORDERS.md`.
- What a price is for (lb, piece, box, dozen): `customer-app/src/utils/units.js`, on the server `unitOf` in `functions/orderTotals.js` (keep in step). Correcting the saved menu with backup and undo: `tools/catalog/`. Website phases: `PROGRESS.md`.
- Type, occasions and flavours of a product, which occasions customers see: `customer-app/src/utils/occasions.js` (website, admin, app). Search, filters and chips of the menu: `website/src/lib/search.js`, `filters.js`. Offers with dates and terms: `customer-app/src/utils/offers.js`, entered in Settings.
- Weights, servings, message length and flavour choices of a cake: `customer-app/src/utils/cakeChoices.js` (flavours again in `functions/orders.js`, keep in step). Food facts still missing: `missingFacts` in `shopWords.js`, listed on the admin page Products; the owner's list to fill in: `docs/Food_Facts_To_Complete.csv`. One form for product page and cart: `website/src/components/ChooseProduct.js`.
- Custom cakes: guests to pounds, tiers and estimate in `customer-app/src/utils/cakePlan.js` and its twin `functions/cakePlan.js` (keep in step), entered in Settings (`src/components/CakePlanSettings.jsx`). The steps of the form: `website/src/lib/cakeForm.js`; what is kept during a refresh: `website/src/lib/client/cakeDraft.js`.
- Proof of our work (portfolio, reviews from outside, About texts): `customer-app/src/utils/ourWork.js`, entered on the owner's page Our Work (`src/pages/OurWork.jsx`) and in Reviews (`AddReview.jsx`); empty means not shown. Edited photos of our own cakes and where they go: `tools/catalog/works.js` (`npm run catalog -- plan staging photos`). Pages of occasions, starting price, lead time: `website/src/lib/occasions.js`; meaning of each status: `website/src/lib/tracking.js`.
- Addresses of products (name only, old ones with id answer 301, earlier names): `withSlugs`, `findBySlug` in `customer-app/src/utils/links.js`, `website/src/app/moved-product`. Own domain and the way back: `docs/DOMAIN.md`. Google (titles, `SHOW_IN_GOOGLE`, the owner's steps): `docs/GOOGLE.md`; the bakery's social pages: `SOCIAL` in `shopFacts.js`.
- Roles: Owner and Staff in `users/{uid}.role`. Keep `src/context/access.js` and `firestore.rules` in step.
- What is tested, known gaps, load and cost numbers: `docs/TESTING.md`; checklist for people with a phone: `docs/Phone_Checklist.pdf` (made from `phone-checklist.html`).
- Play Store and App Store: `docs/STORES.md` (forms, mock review, steps), texts in `store/listing.json`, pictures in `store/graphics/`. Reported reviews: `functions/reviews.js`. Stars come only from real reviews (`customer-app/src/utils/reviews.js`).
- Security review, limits, two-step login, App Check plan: `docs/SECURITY.md`; hacked account or leaked data: `docs/INCIDENT.md`. Money: only `functions/payments.js` (payments, refunds; daily totals in `src/pages/Payments.jsx`; gateway comparison: `docs/PAYMENTS.md`). Access alerts: `functions/team.js`. Floods: `functions/spam.js`, `limits.js`. Browser limits (CSP): `vercel.json`, `website/src/proxy.js`.
- Areas, time slots, preparation time, map links: `functions/delivery.js` and its twin `customer-app/src/utils/delivery.js` (keep in step). Food facts and shared sentences: `customer-app/src/utils/shopWords.js`. Visit counts: `functions/visits.js`. How early and how far ahead, closed days, most orders per day: same files, `USUAL` holds the owner's values. Guide and proposals: `docs/PAKISTAN.md`; 90-day plan: `docs/MARKETING.md`.
- What the bakery promises (delivery area, servings, changes, cancelling, venue, answer times, policy date) and the shared questions of FAQ, Terms, Refunds, Contact and Delivery: `customer-app/src/utils/shopFacts.js`, for website and app. The one delivery charge: `oneFee` in `customer-app/src/utils/pricing.js` and `functions/orderTotals.js` (keep in step). Payment accounts are never shown on the website or in the app, only sent in a message.
- Which database is used: `environments.js` next to each `firebase/config.js`. See `docs/DATABASES.md`.

## Checks

```
npm run lint
npm test              # unit tests with an in-memory Firebase
npm run test:rules    # security rules and placeOrder in the real emulators (needs Java 25)
npm run test:load     # many orders at once in the emulator, about a minute
npm run build
npm run check:build path/to/app.aab   # the finished file for the store (.aab or .ipa)
npm run check:live -- local http://localhost:3200   # looks at an online bakery from outside; production only with the owner's yes
npm run check:secrets # secret keys in the code; add "history" for every commit
npm run crawl         # opens every page; heavy, run "admin", "mobile" and "website" separately on a small computer
npm run crawl website sizes  # or orders: one part of the website
npm run crawl mobile sizes   # only the small phone with large letters, under a minute
```
