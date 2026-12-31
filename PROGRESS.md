# Website phases: progress

Live website: https://alizay-baking.netlify.app

**Phases** here are the owner's website plan of 30 December 2026. They are not the ten **stages** in `CLAUDE.md`; the rules there still apply too.

## Rules for all phases

- Reply to the owner in simple Roman Urdu. Write website text in clear English.
- Keep the existing pink/cream/maroon design, fonts, header/footer, 404 page, skip link and form labels.
- Never invent prices, reviews, ingredients, allergens, account numbers, delivery areas or statistics. If something is missing, ask the owner and never publish a placeholder.
- Do only the current phase. Do not break cart, checkout, login, tracking or existing orders.
- Before any database change, make a backup and a reversible migration, and show the owner the plan.
- Never expose secret keys. Do not deploy to production without the owner's approval.
- End each phase with: files changed, tests run and results, what the owner should check, and what is still needed from the owner.

## Checklist

- [x] **Phase 0:** look at everything, no code changes (30 December 2026)

- [x] **Phase 1:** catalog trust: photos, units, spelling (30 December 2026). The code is ready on the branch `website-phase-1`; **not online yet**, the saved menu is **not changed yet** (see "Phase 1" below)

- [x] **Phase 2:** event booking: dates, preparation time, closed days, advance, guests (30 December 2026). The code is ready on the branch `website-phase-2`; **not online yet** (see "Phase 2" below)

- [x] **Phase 3:** the same facts everywhere: contact, delivery, questions, policies (30 December 2026). The code is ready on the branch `website-phase-3`; **not online yet**, the saved contact details are **not changed yet**, and Terms, Refunds and Privacy **wait for the owner's approval** (see "Phase 3" below)

- [x] **Phase 5:** enough information to decide: product page and cart (30 December 2026). The code is ready on the branch `website-phase-5`; **not online yet**, and the food facts **wait for the owner** (see "Phase 5" below)
- [x] **Phase 6:** the cake builder as an ordering tool (30 December 2026). The code is ready on the branch `website-phase-6`; **not online yet**. The estimate is **switched off until the owner confirms the prices** (see "Phase 6" below)
- [x] **Phase 7:** trust and design (30 December 2026). The code is ready on the branch `website-phase-7`; **not online yet**, and the real photos, texts and reviews **wait for the owner** (see "Phase 7" below)
- [x] **Phase 8:** final check and launch preparation (30 December 2026). The code is ready on the branch `website-phase-8`; **not online yet, waits for the owner's approval** (see "Phase 8" below)

The owner has not described the later phases yet. This list is **only a proposal**.

- [ ] the bakery's own photos
- [ ] ingredients, allergens and flavours of all products, from the owner
- [ ] occasions: birthday, wedding, Umrah, graduation, and a way to find them
- [ ] trust: real reviews, food licence
- [ ] real orders: Blaze plan, server, backup, real database
- [ ] full test on real phones, own domain, Google, launch

## Phase 0: what was found

### Technology

| Part | What is used |
| --- | --- |
| Website | Next.js 16.5.3, React 19.3, plain CSS (`website/src/app/globals.css`) |
| Database | Google Firestore. Real: `alizay-baking`. Test: `alizay-baking-staging`. **The live website reads the test one** (`netlify.toml`) |
| Login | Firebase Auth: email and password for accounts; guests confirm their mobile number with an SMS code from Firebase |
| Order server | Firebase Cloud Functions in `functions/`. **Not online in either project** (404 on 30 December 2026): checkout, custom cake requests and tracking cannot finish |
| Photos | Saved as text inside the product documents; `website/src/app/photo` turns them into pictures. No file storage |
| Admin panel | React and Vite in `src/`, made for Vercel |
| Mobile app | Expo in `customer-app/`. The website shares its price, stock and delivery rules |
| Deployment | GitHub `mudassirafzal00381/Alizay-Baking`, branch `main`. Netlify builds by itself after a push that changes the website |

### Where each page is

Pages are in `website/src/app/`, their parts in `website/src/components/`.

| Page | File | Important parts |
| --- | --- | --- |
| Home | `page.js` | `CakeMaker.js`, `Products.js`, `Categories.js` |
| Menu, category | `menu/page.js`, `category/[name]/page.js` | `Products.js`, `Search.js` |
| Product | `product/[item]/page.js` | `ChooseProduct.js` |
| Cart | `cart/page.js` | `CartView.js`, `lib/client/cart.js` |
| Checkout | `checkout/page.js`, `order-confirmation/page.js` | `CheckoutForm.js`, `CodeField.js`, `lib/slots.js` |
| Custom cakes | `custom-cake/page.js` | `CustomCakeForm.js`, `PhotoField.js` |
| Offers | `offers/page.js` | shows only products with a real discount; none now |
| Delivery | `delivery/page.js` | `customer-app/src/utils/delivery.js`, `shopWords.js` |
| FAQ | `faq/page.js` | |
| Contact, About | `contact/page.js`, `about/page.js` | `ContactList.js` |
| Track | `track/page.js` | `TrackForm.js`, `Progress.js` |
| Account | `account/` | `AccountView.js`, `OrderList.js`, `OrderView.js` |
| Policies | `privacy/`, `terms/`, `refunds/`, `delete-account/` | `Words.js` |
| Header, footer, 404 | `layout.js`, `not-found.js` | `Header.js`, `Footer.js`, `BottomBar.js` |

### Where the data is

| Data | Place |
| --- | --- |
| Products, price, description, photo, stock | Firestore `products/{id}` |
| What a price is for | Since Phase 1 `priceUnit` (lb, piece, box, dozen) and `unitCount` in the product, `customer-app/src/utils/units.js`. Without one: "cake" but not "cup" in the category name means lb |
| Categories and their pictures | Firestore `categories/{id}` |
| Contact, opening hours, custom cake prices, areas, time slots, advance, payment accounts | Firestore `settings/global` |
| Delivery fee | No areas are saved, so the fixed values in the code apply: PKR 150, free from PKR 3,000 (`customer-app/src/constants/orderConstants.js`, `functions/orderTotals.js`) |
| Date of an order | `deliveryDate`, `deliveryTime`, `slot` in `orders/{id}` and `customOrders/{id}` |
| Free places on a day | Counted from the orders, only when time slots with a limit are saved; none are. There is no list of days off |

`npm run staging:menu` copies the real menu to the website. A change in the admin panel does **not** reach the live website by itself.

### Products

`docs/products-export.csv`: all 41 products of the real database, read on 30 December 2026. "unit" is what the website shows today.

### Risks

1. **Orders cannot be finished on the website**, and nothing on it says so. The customer sees "No answer from the bakery" only at the end.
2. **Invented prices are online:** the custom cake prices PKR 1,200 and 2,000 per pound (Home and Custom cakes) are test values. The real database has other ones: Marble Cake 700, Per Pound Cake 1,400, 2 Pound Cake 2,800, 3 Pound Cake 4,200. The website writes "per pound" behind each of them, which would be wrong for the last two.
3. **Wrong units:** cupcakes sold as a set of 6 are shown "per piece". Cookies at PKR 600 to 1,200 "per piece" are probably a box.
4. **Photos:** several show other bakeries' names, a watermark or other customers' names. Using them can be a copyright problem and misleads customers.
5. **Weddings:** checkout accepts only the next 7 days. The custom cake form accepts up to a year.
6. **Real customers in the test database:** somebody who makes an account on the live website is saved in the test project.
7. **No automatic backup** of the real database (`docs/BACKUP.md`).
8. **Two copies of the settings:** email and address are filled in only in the test project. In the real one they are empty.
9. The FAQ and Contact pages speak of payment accounts, but none are entered.
10. GitHub `main` has a newer commit (`6e809c5`, README) than this computer. Take it in before the next push.

### Questions for the owner

1. What belongs in Phases 1-8? Or is the proposal above fine?
2. Per pound or whole cake: Dark Chocolate 3,000; Choclate Loaded 3,500; Rose & Gold Wedding 4,500; Choco Lava 1,000; Good Luck 1,000; Bento Anniversary 700?
3. Custom cake prices: is 1,400 per pound right for all? What is "Marble Cake 700": half a pound?
4. Cupcakes 1,200 to 1,500: for 6? Cookies 600 to 1,200: for how many, or per kilo? Brownies and donuts: per piece?
5. Do you really make these three, which look like demo products: Gourmet Rose Velvet Cupcakes (120), Gold Dust Pink Glazed Donuts (90), Rose & Gold Tiered Wedding Cake (4,500)?
6. Which photos are of your own cakes? Please send your own for the others.
7. Is delivery PKR 150, and free from PKR 3,000? Which areas, and what does each cost? Outside Muzaffargarh too?
8. How many days ahead: normal cake, custom cake, wedding cake? How many cakes a day at most? Which days are you closed?
9. Advance for custom and wedding cakes: how many percent? (Enter account numbers yourself in the admin panel, never in chat.)
10. Smallest weight for a cake, and for a wedding cake with tiers?
11. Ingredients and allergens of each product. Is there anything without egg? Is there a food licence number?
12. When do you want the Blaze plan (it needs your card)? Website orders cannot start without it.

## Phase 1: catalog trust

What the owner asked for: list and remove photos of other brands, one aspect ratio and useful alt text, a price unit on every product, a table of suspicious prices, spelling and Title Case, old addresses keep working.

### How it works now

- **Unit:** `priceUnit` and `unitCount` in every product; required in the admin panel. Shown on cards, product page, cart, checkout, saved orders, WhatsApp messages, slips and in the app. "lb" is what makes a price multiply by the weight, on the server too.
- **Photo:** a product without its own photo shows `website/assets/photo-soon.png` (drawn by `tools/catalog/tiles.mjs`). The built-in computer pictures are never shown for products. `photoAlt` describes a photo, `hasPhoto` says whether there is one.
- **Home page:** the computer pictures were replaced by drawings (`website/src/components/CakeDrawing.js`), `share.jpg` too.
- **Old addresses:** `/category/cup-cake` and `/category/weednig-cakes` lead to the new names (`findCategory` in `website/src/lib/shop.js`). Product addresses contain the id and always redirect.
- **Order of the first products on Home:** those with a photo first, then the featured ones.

### Changing the saved menu

`npm run catalog -- plan staging` shows everything and writes nothing. `apply` saves a backup in `backups/` first and prints the command for `undo`. Rules: `tools/catalog/changes.js`. It never changes a price. Rehearsed in the emulator with the 41 products of the website (`node tests/local/rehearse.mjs`): 45 documents change, undo gives exactly the old menu back.

Order for going online: 1. push the code, 2. `apply staging`. The other way round, the old website would show the new categories but still "per piece" for a box.

### Waiting for the owner

1. A yes for `apply staging` and for the push. The real database comes later, separately; the slider pictures there show another shop's mark on a box.
2. The prices in the table of the report: none was changed. Units that were only kept as shown before: all cookies, brownies, donuts, and the cakes Bento 700, Good Luck 1,000, Choco Lava 1,000, Dark Chocolate 3,000, Chocolate Loaded 3,500, Rose & Gold 4,500.
3. Own photos. The remaining 33 look like photos from the internet too; which ones are the bakery's own is unknown. Other customers' names or messages are on: Umrah Mubarak, Kaaba Theme, Diploma Graduation. Small (under 400 px): Elegant Minimalist, Brownies, Chocolate Fudge, Classic Glazed Donut, Diploma, Vanilla Blossom, Vanilla Celebration.

### Tests (30 December 2026)

- Unit tests: functions and website 377 passed; app 167 passed; admin 177 passed. In the last full run 3 admin tests ran out of time on the busy computer; alone they pass.
- Rules and server in the emulators: 1029 passed. Lint, secret check, admin build and website build: fine.
- Pages opened by the crawler: app (small phone) 70 and admin 95 without a problem. Website 60 pages, 3 test orders: Home 1984 ms on slow 4G when run alone (limit 2500; 3064 with other tests running). The last run showed three connection messages of Firebase while an account was being deleted; the run before did not. Cause not examined, code not changed in this phase.
- With the old rules put back, 4 of the 11 new unit and spelling tests of that moment failed, as they should.
- Not tested: real phones, real SMS codes, the live website with the corrected menu.

## Phase 2: event booking

### Values

| What | Value | Who said it |
| --- | --- | --- |
| Normal items, days ahead | 7 | owner |
| Custom, wedding and event cakes, days ahead | 90 | owner (plan) |
| Preparation: all products / wedding cakes / custom cakes | 24 / 72 / 24 hours, custom never less | owner |
| Advance | 50% of custom orders | owner |
| From which total an order is "large", most orders per day, closed days, payment accounts | nothing saved, so none applies | **waiting for the owner** |

They are in the code (`USUAL` in `functions/delivery.js` and its twin, `advanceFor`), used while Settings has nothing else. **So no database change was necessary.** The owner changes them under Settings; one product can have its own hours on the Products page.

### How it works now

- **Event cake** = category with "custom" or "wedding", an own picture, or any occasion at the product. One of them opens the 90 days for the whole cart; the slowest item decides the preparation time.
- **Wedding cake** = category name with "wedding". The products in "Anniversary Cake" have the occasion "Wedding" but get 24 hours, unless the owner gives them their own.
- **Server** (`functions/orders.js`): checks date, preparation time, closed day, most orders per day, slot, price and total again. The checkout only shows them. All dates are Pakistan's.
- **"Order by"** (`website/src/components/OrderBy.js`): the last starting time of the next possible day, minus the preparation time.
- **Guest:** no SMS code. `confirmBy` is `call` or `whatsapp`, status `awaiting_confirmation`. Limits: 3 orders a day for one number, 10 an hour from one internet address, 60 an hour from all guests, and a hidden field. Numbers and addresses are kept only as fingerprints.
- **Advance:** pending → received (staff: "Customer Says It Is Sent") → confirmed (staff enters the payment). Worked out from the order, `depositOf` in `customer-app/src/utils/pricing.js`.
- **Custom requests of guests** have no chat: the panel saves the price and opens WhatsApp with a ready message.

### Must be known

- The functions are still not online in either project, so orders still cannot be finished on the live website.
- The rules, functions and website belong together. Order: rules and functions first, then the website.
- `oldAppMayOrder()` in `firestore.rules` still lets old app versions save orders directly. These do not pass the new checks (`docs/ORDERS.md`).
- Whether the internet address arrives as expected behind Google's servers can be checked only after the deployment.

### Tests (30 December 2026)

- Unit tests: functions and website 422, app 167, admin 187 passed. Rules and server in the emulators: 1050 passed. Lint, secret check, admin and website build: fine.
- The owner's list is in `tests/functions/booking.test.js` and `tests/website/booking.test.jsx`: same-day custom cake, wedding 60 days ahead, mixed cart, closed date, guest, pickup, delivery, changed price and date. With the old server code 23 of the 31 server tests failed, as they should.
- Crawler: website 60 pages and 3 test orders, admin 95 pages, app 70 screens (small phone only). Admin and app: no problem. Website: again three connection messages of Firebase while an account was being deleted, as in Phase 1; cause still not examined.
- Not tested: real phones, sending on WhatsApp, the load test, the live website and servers.

## Phase 3: the same facts everywhere

### Decided by the owner (30 December 2026)

| What | Value | Where to change it |
| --- | --- | --- |
| Calls and WhatsApp | one number for both, 0306 1919029 | Settings (needs the database change below) |
| Email | aleezaybaking@gmail.com is right | Settings |
| Answers on WhatsApp | 8 AM to 10 PM, every day | Settings > When You Answer Customers |
| Delivery | PKR 300 everywhere in Muzaffargarh, never free | Settings > Delivery Charge, Free Delivery From; or a list of areas |
| Venue | delivery only, no setup | `shopFacts.js` |
| Servings | 4 to 6 people per pound | `shopFacts.js` |
| Cancelling | free until confirmed; after that final, the advance is not paid back | `shopFacts.js` |
| Changes after confirmation | until 12 hours before, all cakes | `shopFacts.js` |
| Eid and busy days | order 2 to 3 days ahead | `shopFacts.js` |
| Tasting | not offered. Cream, fondant and eggless: yes | `shopFacts.js` |
| Payment accounts | not on the website or in the app, only in a message | Settings, used by "Message to customer" |

### How it works now

- **One source:** what the owner changes is in Firestore `settings/global`; the code has the values above while a field is empty. Everything else that the bakery promises is in `customer-app/src/utils/shopFacts.js`, with the sentences themselves. Contact, FAQ, Delivery, Checkout, Terms, Refunds and the app's FAQ and Terms use them.
- **Delivery price:** decided by the server (`oneFee` in `functions/orderTotals.js`), from the same Settings.
- **Contact form:** writes a message and opens WhatsApp or the email program. Nothing is sent to or saved by the website.
- **Payment accounts:** the website does not read this field any more. The database itself lets everybody read `settings/global`, as before: do not enter anything there that must stay secret.
- **Outside Muzaffargarh:** the texts ask customers to write first. The checkout does not refuse another city, because names are spelled in many ways; staff sees the address before confirming.

### Written by us, to be checked by the owner

- "Minimum order: None" in the delivery table (the checkout has none).
- Fondant or cream, keeping and carrying a cake (fridge, not more than 2 hours outside, less in heat).
- Terms, Refunds and Privacy, in force from 1 January 2027 (`POLICY_DATE`). They are a draft, not legal advice. Change the date if they go online later.

### Changing the saved contact details

`npm run catalog -- plan staging contact` (or `production`) shows the changes and writes nothing; `apply` saves a backup first and prints the command for `undo`. Rules: `tools/catalog/contact.js`. Test database: WhatsApp number, Instagram, Facebook. Real database: these, plus email and address, which are empty there.

### Tests (30 December 2026)

- Unit tests: functions and website 434, app 166, admin 189 passed. Rules and server in the emulators: 1050 passed. Lint, secret check, admin and website build: fine.
- `tests/website/facts.test.jsx` reads Contact, FAQ, Delivery, Terms, Refunds and Privacy and compares the facts, with the usual and with changed Settings. Four rules were switched off on purpose (delivery charge missing in the custom order form, account only while an advance is open, empty contact form, website asking for the accounts): each time a test failed, as it should.
- Found by a test and corrected: a custom order saved very quickly in the admin panel would have had no delivery charge.
- Crawler: website 60 pages and 3 test orders, no problem (the Firebase messages of Phases 1 and 2 did not come back; one earlier run was useless because the computer went to sleep). App 70 screens on the small phone, no problem. Admin 95 pages, no problem.
- Not tested: real phones, sending on WhatsApp, the load test, the live website and servers.

## Phase 4: shopping by occasion

### How it works now

- **Three separate things:** type = `category` (Cakes, Cookies...), `occasions` (a list, more than one is fine), `flavours` (a list). Rules for website, admin and app: `customer-app/src/utils/occasions.js`. The old single `occasion` counts only while a product has no `occasions`; the admin panel keeps it in step (the first occasion) for older copies of the app.
- **Which occasions customers see:** those that are active on the admin page Occasions and have at least one product. The owner's eight come first, then Good Wishes, Graduation, Hajj & Umrah.
- **Menu:** search in `website/src/lib/search.js`, filters, sorting and chips in `filters.js`. Everything is in the address, so Back, bookmarks and links work, also without JavaScript. A choice that finds nothing is not offered; that is why **Eggless is not there until a product is marked eggless**.
- **Search:** every word must fit. Long words (7 letters or more) and words that no product has are also compared with small typing mistakes: 1 mistake from 4 letters, 2 from 8.
- **Stars:** only from approved reviews with a customer account. The four samples in the real database have none and do not count.
- **Offers:** Settings > Offers (name, items, price, first and last day, terms; all needed). Shown from the first to the last day in Pakistan. Without an offer and without a product with a lower price, Offers is not in the header, footer or sitemap. Offers are ordered on WhatsApp: the cart does not know their price.
- **90 days ahead** counts for cakes with an occasion, no longer for cookies and cupcakes (`isEventLine`, both twins).

### Waiting for the owner: the mapping

`docs/Occasions_Plan.pdf` has all 41 products, with what comes from the bakery's own words and what is only an idea. **Nothing is saved.** `npm run catalog -- plan staging occasions` (or `production`) shows the 60 changes; `apply` saves a backup first; `undo` also removes the occasions that were added. Until then the website works with the old single occasion. Rules: `tools/catalog/occasions.js`.

### Tests (30 December 2026)

- Unit tests: functions and website 468, app 168, admin 191 passed. Rules and server in the emulators: 1050 passed. Lint, secret check, admin and website build: fine.
- The owner's list ("birthday" finds all birthday products, filters together, Back keeps them) is in `tests/website/finding.test.jsx`, with the 41 real names and the proposed mapping, and in a real browser on a phone and a computer size (`findInMenu` in `tests/e2e/website.js`).
- Five rules were switched off on purpose (typing mistakes, filters together, sample reviews, empty occasions, last day of an offer): each time tests failed, as they should.
- Crawler: website 72 pages and 3 test orders, app 70 screens on the small phone, admin 95 pages: no problem.
- The mapping was rehearsed in the emulator with a copy of the test menu: apply, undo (exactly the old menu again), apply. Prices did not change.
- Only the browser showed that the menu page with filters answered with an error (functions given to a browser component); now there is a test for it.
- 16 checkout tests failed every evening, because "tomorrow, 5 PM" is then less than 24 hours away. The app was right; the tests now have a fixed morning or order two days ahead.
- Not tested: real phones, sending on WhatsApp, the load test, the live website and servers.

## Phase 5: enough information to decide

### How it works now

- **Food facts:** the page says only what the bakery has entered. Everything else reads "Please ask us before ordering". An allergen is "not in the recipe" only after the owner has ticked "I checked the whole recipe". New fields of a product: `allergensChecked`, `sugarFree` (yes, order, no), `storage`, `flavourChoices`. No migration: without them everything works as before.
- **What is missing** is listed on the admin page Products ("41 products need food facts"), and in `docs/Food_Facts_To_Complete.csv` for filling in by hand.
- **Flavour or filling:** with two or more `flavourChoices` the customer has to pick one, at the same price. Orders from the app or an old cart without a choice are still taken and say "Not chosen, please ask".
- **Weight:** 1, 1.5, 2, 3 and 5 lb on the website, 4 to 6 people per lb. The app keeps its free field. The server takes 0.5 to 100 lb.
- **Message:** 50 letters, like in the app. A longer message in an old cart can still be ordered.
- **Picture:** JPG, PNG or WebP up to 10 MB, made small in the browser. The browser and the server look at the first bytes, not only at the name; the server takes at most about 450 KB per picture.
- **Cart:** Edit opens the same form as the product page. The fee is added only after delivery or pickup is chosen; the checkout has the same answer. "Add PKR X for free delivery" appears only when Settings has an amount for free delivery (now: never free). Extras are cupcakes, candles and cards, only when they are on the menu.
- **Old carts** are repaired each time they are read: another weight stays possible, a damaged one has to be chosen again.
- **Reviews:** approved, from a customer account, first name only.

### Tests (30 December 2026)

- Unit tests: functions and website 528, app 168, admin 192 passed. Rules and server in the emulators: 1050 passed. Lint, secret check, admin and website build: fine.
- The owner's list (every weight, invalid weight, editing, long message, wrong file, pickup and delivery totals) is in `tests/website/choices.test.jsx`, `tests/functions/choices.test.js` and `booking.test.jsx`, and in a real browser (`guestOrder` in `tests/e2e/website.js`).
- Nine rules were switched off on purpose. Eight were noticed at once; for the ninth (old cart lines without a number) a test was added, which then failed as it should.
- Crawler: website 72 pages and 3 test orders, no problem. In the run before, deleting an account once ran into a time limit; it did not come back, cause not found. App 70 screens on the small phone and admin 95 pages: no problem.
- Not tested: real phones, sending on WhatsApp, the load test, the live website and servers.

## Phase 6: the cake builder as an ordering tool

### How it works now

- **Six steps:** occasion and date, guests and size, design and flavour, delivery or pickup, contact, review (`website/src/components/CustomCakeForm.js`, rules in `website/src/lib/cakeForm.js`). No cake is chosen beforehand: all cakes are one choice, and the bakery's category follows from the occasion. The other questions still come from the admin page Builder Options.
- **One calculation** for the first page, the form, the admin panel and the server: `customer-app/src/utils/cakePlan.js` and its twin `functions/cakePlan.js`. Guests / 5 (the middle of 4 to 6 people per lb) in half pounds: 9 guests 2 lb, 17 guests 3.5 lb, 35 guests 7 lb in 2 tiers, 200 guests 40 lb in 4 tiers. Up to 2000 guests and 500 lb.
- **Settings > Custom Cake Calculator:** people per pound, from how many lb a cake has 2, 3 and 4 tiers (6, 12 and 25 lb are **our proposal**), price of one more tier (empty: nothing), "show customers an estimate" (off), hours for an answer (empty: no promise), contact for weddings and events (empty: not shown).
- **Estimate:** weight x price per lb from "Custom Cake Pricing", plus the extra tiers, plus delivery. Without a chosen finish it goes from the cheapest to the most expensive. "2 Pound Cake" is the price of a whole cake and is not used. The website only shows it; the server counts it again and saves it as `estimate`. `quotePrice` stays 0 until the bakery sends the price.
- **Kept while filling in:** in this tab only (`sessionStorage`), never in the address. After sending, only the reference number and the WhatsApp text stay. That text has no name, number or address.
- **Request:** new checked fields `guests`, `estimate`, `deliveryTime`, `fulfillmentType`, `deliveryAddress`, `deliveryArea`, `venue`, `landmark`, `moreImages` (3 pictures together). The app sends none of them and works as before. The admin panel shows them and fills in the order form; filling, allergies and budget go into the instructions for the baking team.
- **Wedding:** needs its 72 hours also when the cake itself is called something else.
- **Example cakes** beside the form: products with the tick "We made this cake ourselves, and the photo is ours". None has it yet, so nothing is shown.
- **Not offered, as the owner said:** tasting and setup at the venue. So there is no fee for them.
- Also corrected: after a login or a new account the website goes on at once, and no longer waits for an answer of the database. This was seen in the browser test as "delete account" running into a time limit.

No migration: every new setting and field can be missing.

### Tests (30 December 2026)

- Unit tests: functions and website 591, app 168, admin 202 passed. Rules and server in the emulators: 1050 passed. Lint, secret check, admin and website build: fine.
- The owner's list (9, 17, 35 and 200 guests, back and next, refresh, failed picture, first page to form) is in `tests/website/cakeForm.test.jsx` and `cake.test.jsx`, and in a real browser (`customRequest` in `tests/e2e/website.js`).
- Eleven rules were broken on purpose. Ten were noticed at once; for the eleventh (allergies reach the order) a test was added, which then failed as it should.
- Crawler: website 70 pages and 3 test orders, app 70 screens on the small phone, admin 95 pages: no problem.
- Not tested: real phones, sending on WhatsApp, the load test, the live website and servers.

## Phase 7: trust and design

### How it works now

- **The main rule:** what the owner has not entered is not on the website. No section, link or page appears empty. Nothing was written for the owner.
- **First page:** delivery area, starting price and lead time in the hero, beside the same two buttons. The price is that of the cheapest cake per lb in stock (`startingPrice` in `website/src/lib/occasions.js`), never that of a cookie. Below it: delivery strip, photos of our cakes, reviews, baker. "Our bestsellers" stands there only when the owner has ticked three products or more; until then it says "From our menu".
- **Pages of occasions:** `/occasion/birthday`, `wedding`, `anniversary`, `baby-shower`, `eid`. Texts and drawings stand in `LANDINGS`; price, times, servings and answers come from the menu and the settings. They are in the sitemap only when they have a product or a cake.
- **Portfolio:** database collection `portfolio`, entered on the new admin page **Our Work** (owner only). A cake can be shown only with a photo and the tick that cake and photo are the bakery's own; the database rules check this too. Website: `/our-cakes`. "Order something similar" fills in occasion, guests, weight, tiers, flavour and a note, and keeps what the visitor has typed (`website/src/lib/similar.js`).
- **Reviews:** the owner can enter a review from Google, Facebook, Instagram, WhatsApp or from the shop (admin, Reviews). It needs its source and the customer's permission, and always waits for approval. It names its source on the website and does not count for the stars. The four old samples are never shown.
- **About:** baker, photos, story, experience, hygiene, ingredients and events, also on the page Our Work (`settings/about`, `settings/shopfront`).
- **Track Order:** what each status means and when the bakery confirms (`website/src/lib/tracking.js`). A number of hours is promised only when it stands in Settings.
- **Design:** larger logo picture with the name as real text, lower pink bands, one search box, one kind of button.

No migration: only new collections and fields, all of them optional. **The new `firestore.rules` must be published before the admin page can save.** Until then the website works and simply shows no portfolio.

### Tests (30 December 2026)

- Unit tests: functions and website 616, admin 211, app 168 passed. Rules and server in the emulators: 1135 passed. Lint, secret check, admin and website build: fine.
- New: `tests/website/proof.test.jsx`, `tests/admin/ourWork.test.jsx`, and `similarCake` in `tests/e2e/website.js`.
- Seventeen rules were broken on purpose. Sixteen were noticed at once; for the other one (two bestsellers must not hide the rest of the menu) the test was made stricter, and then it failed as it should.
- Crawler: website 84 pages and 3 test orders, admin 100 pages, app 70 screens on the small phone: no problem.
- One app test ran into its time limit once, while other tests were running. It passed on its own and in the complete run afterwards.
- Not tested: real phones, real photos, the load test, the live website and servers.

## Phase 8: final check and launch preparation

### How it works now

- **Header:** up to 1000 px Cart stays in sight beside one menu button with all pages (`website/src/components/MobileMenu.js`, a `<details>` that also opens before the page can react). The bar at the bottom of the phone is gone. WhatsApp is a link in the menu, on the product page and in the footer; it never floats over anything.
- **Order bar on phones:** amount and button stay in sight on the product page (fixed), custom cake and checkout (sticky): `.end-of-form` in `globals.css`.
- **Day in the checkout:** up to 31 days a list, longer a calendar that says why a day is not possible.
- **Waiting:** the outline of a form (`Waiting.js`) and a small cake behind pictures instead of empty pink blocks. Next.js already sent pictures as WebP in fitting sizes, lazily and with their place kept; now a test watches it.
- **Product addresses:** `/product/red-velvet-cake`. The old `/product/red-velvet-cake--id` answers 301 (`website/src/app/moved-product`), also when the name has changed. The admin panel remembers earlier names (`earlierNames`, 20 at most). Two products with the same name: the older one keeps it, the other one gets its id behind it. Cart and orders still use the id. The app opens both kinds.
- **Search engines:** titles and descriptions with the place, bakery and product facts with breadcrumbs, picture for shared links. Stars only when the page itself shows real reviews.
- **Own domain:** `docs/DOMAIN.md`, with the way back. After it is set, the netlify.app address leads there with 301 (`ownAddress` in `website/src/proxy.js`).

No migration: `earlierNames` is a new, optional field, written when a product is renamed.

### Lighthouse (phone, slow 4G, old and new version in turn on the same computer, 30 December 2026)

Performance / Accessibility / Best Practices / SEO:

| Page | Before | After | Movement before, after |
| --- | --- | --- | --- |
| Home | 75 / 97 / 100 / 100 | 79 / 100 / 100 / 100 | 0, 0 |
| Menu | 84 / 100 / 100 / 100 | 87 / 100 / 100 / 100 | 0, 0 |
| Product | 84 / 100 / 100 / 100 | 74 / 100 / 100 / 100 | 0, 0 |
| Birthday cakes | 84 / 100 / 100 / 100 | 80 / 100 / 100 / 100 | 0, 0 |
| Custom cake | 75 / 100 / 100 / 100 | 81 / 100 / 100 / 100 | 0, 0 |
| Cart | 86 / 100 / 100 / 100 | 92 / 100 / 100 / 100 | 0, 0 |
| Checkout | 71 / 100 / 100 / 100 | 83 / 100 / 100 / 100 | 0.194, 0 |
| Track | 80 / 100 / 100 / 100 | 84 / 100 / 100 / 100 | 0, 0 |
| Contact | 81 / 100 / 100 / 100 | 86 / 100 / 100 / 100 | 0, 0 |

- **SEO** is counted without one line: the copy is closed for Google on purpose, and with that line Lighthouse says 69. It is the same online until `SHOW_IN_GOOGLE=yes`.
- **Performance** was measured once per page and changes by about 10 points from run to run.
- **Product page:** Lighthouse estimates a later main picture (1.1 s before, 2.8 s now). Measured three times each on a slowed-down line, old and new were the same (1.3 to 1.8 s). In the new version the drawing behind the photo counts as the largest part, before it was the heading.
- What costs time is the JavaScript of React and Next.js on a slow phone.

### PASS, FAIL, NEEDS OWNER

Read from the online menu copy (41 products) on 30 December 2026.

| Point | Result | Why |
| --- | --- | --- |
| Own photos | NEEDS OWNER | nobody has said which photos are the bakery's own |
| Price units | NEEDS OWNER | 0 of 41 saved. Correction ready and rehearsed: `npm run catalog -- plan staging` |
| Spelling | NEEDS OWNER | "Choclate", "Creame", "brownies" still in the saved menu; the same correction |
| Booking window | PASS | 7 days, custom and event cakes 90 |
| Lead times | PASS | 24 hours, wedding 72 |
| Payment accounts | PASS | not shown anywhere, sent on WhatsApp only |
| Delivery zones | PASS | all Muzaffargarh PKR 300, outside: ask first |
| Occasions | NEEDS OWNER | 0 of 41 saved. Proposal ready: `docs/Occasions_Plan.pdf` |
| 41 product details | NEEDS OWNER | 0 of 41 have ingredients or allergens: `docs/Food_Facts_To_Complete.csv` |
| Offers | PASS | none saved, so none is shown |
| Reviews, portfolio | NEEDS OWNER | none yet, so nothing is shown. The new database rules are not published |
| 360 px phone | PASS | browser at 360x740; no real phone |
| Domain | NEEDS OWNER | to be bought |
| Addresses | PASS | clean, old ones 301 |
| WhatsApp number | **FAIL online** | the saved number is an older one, not 0306 1919029. Correction ready: `npm run catalog -- plan staging contact` |
| Orders online | **FAIL online** | the server functions are not online (Blaze plan), so no order can be finished |

### Tests (30 December 2026)

- Unit tests: 1002 passed. Rules and server in the emulators: 1135 passed. Lint, secret check, admin and website build: fine.
- Crawler: website 84 pages, 69 buttons, 3 test orders; admin 100 pages; app 70 screens on the small phone: no problem.
- New in `tests/e2e/website.js`: ten pages at 360, 390, 768 and 1440 px, the menu with the keyboard only, order button in sight, nothing over the page, pictures as WebP with their place kept, 301, titles, canonical, sitemap, and nothing jumps while a page opens. `npm run crawl website sizes` or `orders` runs one part.
- The complete journey (browse, cart, guest checkout, custom request, confirmation, tracking, cancellation, account deletion) ran with test data in the emulator, which forgets everything when it stops.
- Seven rules were broken on purpose; each time a test failed, as it should.
- Found and corrected on the way: Cart lay over the name at 360 px, the checkout jumped while opening, stars for Google could have stood without a review on the page.
- Not tested: real phones, a screen reader, sending on WhatsApp, the load test, a real domain, the live website and servers.

## Google, social pages and speed (30 December 2026, branch `website-seo`)

Asked for by the owner: be found in Google in Muzaffargarh, links to Facebook, Instagram and TikTok, a faster website. Guide for the owner: `docs/GOOGLE.md`.

- **Why it was not in Google:** the online copy said `noindex`, and its robots.txt closed every page. Now open through `SHOW_IN_GOOGLE` in `netlify.toml`, only for the website itself, never for previews or this computer.
- **Words people search for:** titles and descriptions for bakery, cake delivery, cake price, birthday, wedding, anniversary, custom cake and cake shop, each with Muzaffargarh; main heading and a paragraph on the first page; headings of the types. All five occasions are in the sitemap (67 addresses with the menu copy, 41 photos). No two pages have the same title. The first page had lost the name of the bakery in its title.
- **Facts for Google:** name of the website, prices from, menu, the three social pages.
- **Social pages:** in the footer, near the reviews, in the admin settings (new field TikTok) and in the app. The website shows them even before they are saved in Settings (`SOCIAL`).
- **Speed:** lower parts of a page are drawn when somebody comes near them. First page, processor slowed down 4 times, 9 runs each in turn: blocked 500 ms before, 152 ms now. Pages to look at may use a menu up to 10 minutes old instead of waiting for the database; cart, checkout and custom cake at most 1 minute.
- **Found on the way:** the saved menu did not know which database it came from (now in its name); "Design your own" stopped at the wrong place with the late drawing (corrected, checked at four sizes).
- **Stays:** Netlify's free server is in Ohio, so the first answer in Pakistan took 0.7 to 1.2 s. Another region needs a paid plan.
- Position in Google cannot be promised or tested here. Google Business Profile and Search Console need the owner.
- **Tests:** 1007 unit tests, admin 100 pages, website 84 pages with 3 test orders, app 70 screens: no problem. Six rules broken on purpose were all noticed. The database rules did not change and were not run again. Not tested: the live website, real phones.

## Real photos of our own cakes (31 December 2026, branch `website-real-photos`)

Asked for by the owner: take the real pictures from Instagram, new background, sharper, the best ones everywhere.

- **Photos:** 11 cakes from the bakery's Instagram page, cut out and edited on this computer, nothing sent to a service. Only background, light and sharpness changed; the cakes are as baked. Where the name of a customer stood on the board, the board was left out. Files: `tools/catalog/photos/`, list: `tools/catalog/works.js`.
- **Into the database:** `npm run catalog -- plan|apply|undo staging photos` adds 11 cakes to Our Work and a photo to three products whose words fit (Teddy Bear, Vintage Heart, Romantic Heart). Backup and undo as before. Weight and price are not known, so they are not shown.
- **Website:** with three or more own cakes the drawings at the top of the first page become photos; pictures of the occasions and the top of their pages take our own cake first; "Our cakes" speaks of a price paid only when there is one; `share.jpg` shows a real cake.
- **Stays:** the other products keep their older pictures; seven still have none.
- **Tests:** rules and server 1135 passed. Unit tests passed; 40 in the app and admin first ran out of time on a computer short of memory and passed when repeated alone. Apply, undo and apply again rehearsed in the emulator. Five rules broken on purpose were all noticed.
- **Found:** the online copy still had the security rules of 27 December, without the portfolio. They must be published before the photos.

## Real cakes in "Getting married?" and "Write a name on it" (31 December 2026, branch `website-real-photos`)

Asked for by the owner: real cakes in these two sections, with fine movement.

- **Getting married?** Our cake with the bride and groom rises, our mehndi cake rolls in, a light passes over it and petals fall twice, then it is quiet.
- **Write a name on it:** the visitor's words are written letter by letter on a photo of our own cake, in the chosen icing. The small drawing beside it still shows tiers, sponge and topping, and a sentence says which is which. The choices and the way into the custom cake form did not change.
- **Changed in the photos** (`website/public/cakes/`): from the couple cake the "Happy Anniversary" sign was taken off, from the pink cake the old writing; the other four icings are the pink cake coloured on the computer.
- **How:** `Reveal.js` (starts when seen and the picture has arrived, after 6 seconds at the latest; nothing moves for visitors who want less movement), `WrittenCake.js`, `lib/lettering.js`. No new package.
