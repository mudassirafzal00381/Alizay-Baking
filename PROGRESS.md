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

The owner has not described the later phases yet. This order is **only a proposal** and may be replaced.

- [ ] **Phase 2 (proposed):** the bakery's own photos
- [ ] **Phase 3 (proposed):** product page: smallest weight, flavours, sizes, ingredients and allergens from the owner
- [ ] **Phase 4 (proposed):** occasions: birthday, wedding, Umrah, graduation, and a way to find them
- [ ] **Phase 5 (proposed):** wedding and event orders: dates far ahead, days off, orders per day, advance
- [ ] **Phase 6 (proposed):** delivery areas and charges, policies, payment accounts, trust
- [ ] **Phase 7 (proposed):** real orders: Blaze plan, server, SMS codes, backup, real database
- [ ] **Phase 8 (proposed):** full test on real phones, own domain, Google, launch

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
