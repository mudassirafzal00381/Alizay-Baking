# Customer website

`website/` folder. Products, categories, sliders, prices aur settings wahi hain jo admin panel mein hain. Price ya stock badlein to website par **1 minute ke andar** badal jata hai.

## Apne computer par dekhna (test data, asli bakery nahi)

Do terminal kholein.

1. `npm run db` aur "Test database is ready" ka intezar karein.
2. `npm --prefix website run dev` aur browser mein `http://localhost:3200` kholein.

Login: `customer@...` wala test account jo pehla terminal likhta hai. Guest order mein SMS code nahi hota: customer call ya WhatsApp chunta hai aur order "Awaiting confirmation" rehta hai. SMS code sirf guest ke data delete karne par aata hai (test mein pehle terminal mein likha hota hai).

## Admin panel se kya badalta hai

| Admin panel | Website |
| --- | --- |
| Products, Categories, Home Sliders | Menu, photos, offers (asli discount wale products) |
| Settings > WhatsApp, phone, email, timings | WhatsApp button, Contact, checkout ke ghante |
| Settings > Website: address, food licence, delivery areas (charges aur slots: `PAKISTAN.md`) | Har page ke neeche, "Delivery areas" page |
| Settings > Website: Play Store / App Store link | "Get the app" (link khali ho to nazar nahi aata) |
| Custom cake ke sawal | "Custom cakes" page |
| Our Work: apne banaye hue cakes | "Our cakes" page, pehla page, mauqon ke pages (`/occasion/birthday`...) |
| Our Work: About the Bakery (naam, photo, kahani, safai) | "About us" page aur pehla page |
| Reviews > Add a Review (Google, WhatsApp...) | Approve karne ke baad "What customers say" |
| Products > "we really sell most" (kam az kam 3) | "Our bestsellers" |
| Settings > Google Page | Google ka link |

**Shakal:** pehle page par customer apna cake bana kar us par naam likh sakta hai (`CakeMaker.js`). "Ask for this cake" se har pasand (mehman, tareekh, tiers, rang, naam) custom cake ke form mein khud bhari aati hai. Wazan aur andaza "Settings > Custom Cake Calculator" se banta hai. Rang aur icing `globals.css` mein hain.

Jo cheez khali ho, website par nahi dikhti. Koi cheez khud se nahi banayi gayi. Cards par sitare sirf un reviews se aate hain jo asli customer ne likhe aur aap ne approve kiye. Purane 4 namoona reviews nahi ginay jate.

**Mauqe aur offers:** Products mein har cheez ke liye kai mauqe (Birthday, Eid...) aur zaiqe chunein. Jis mauqe mein koi product nahi, woh nahi dikhta. Settings > Offers mein naam, cheezen, qeemat, tareekhein aur sharten likhein; aakhri din ke baad offer aur us ka link khud hat jata hai.

## Muft namoona: Netlify (test menu)

Doosron ko dikhane ke liye. Menu asli menu ki **copy** hai (`npm run staging:menu`, khud nahi badalta), order nahi lagte. Malik ke kehne par (30 Dec 2026) Google ke liye khuli hai: `GOOGLE.md`. 28 Dec 2026 se malik ke kehne par "Sample website" ki line nahi hai, aur phone, WhatsApp, email asli hain (`tools/staging/fill.js`). Is liye customer ko pata nahi chalta ke order nahi lagta: checkout par "No answer from the bakery" aur WhatsApp ka link aata hai. Settings `netlify.toml` mein hain, Netlify unhein khud parhta hai.

1. [app.netlify.com](https://app.netlify.com) par **GitHub se login** karein, **Free** plan. Card na dein.
2. **Add new project > Import an existing project > GitHub**, aur sirf `Alizay-Baking` repo ki ijazat dein.
3. Branch `main`. Base directory `website`, build command `npm run build`, publish `website/.next` khud bhara hua hona chahiye. **Deploy** dabayein.
   **Runtime** mein `Next.js` likha hona chahiye. "Not set" ho to website banti hai lekin har page "Page not found" deta hai (27 Dec 2026 ko yehi hua). Ilaj: Project configuration > Developer settings > Build settings > Configure > Runtime `Next.js`, Base directory `website`, Save, phir Deploys > Trigger deploy > Deploy project without cache.
4. Link `https://....netlify.app` milega. Naam: Project configuration > Change project name.

**Credits:** mahine ke 300 free. Har naya version 15, 1 GB data 20, 10,000 requests 2, server 1 GB-hour 10. Khatam hon to website agle mahine tak ruk jati hai. Is liye version sirf tab banta hai jab website khud badli ho. (docs.netlify.com, 27 Dec 2026)

**Asli bakery ke liye abhi nahi:** pehle Blaze aur functions, phir neeche ke qadam. Tab yehi jagah chalani ho to `netlify.toml` mein `DATABASE` badalna hoga; malik ki haan ke baghair na badlein. Vercel ka free plan karobar ke liye nahi hai (vercel.com/legal/terms, 27 Dec 2026).

## Live karne se pehle (sirf malik kar sakta hai)

Pehle `GO_LIVE.md` ke qadam poore karein: functions ke baghair website par order nahi ho sakta.

1. **Firebase mein website register karein.** Project settings > Your apps > Add app > Web. Nayi **App ID** (`1:...:web:...`) `functions/source.js` ki list `WEBSITE_APP_IDS` mein jayegi, phir functions dobara deploy. Is ke baghair orders "not verified" aayenge.
2. **App Check.** Firebase > App Check > website app > reCAPTCHA Enterprise. Jo "site key" milti hai woh public hai.
3. **Mobile code (SMS).** Authentication > Sign-in method > Phone on karein. Authentication > Settings:
   - **SMS region policy: sirf Pakistan allow karein.** Yeh zaroori hai, warna dhokebaaz doosre mulkon mein SMS bhej kar aap ka bill barha sakte hain.
   - **Authorized domains** mein website ka domain dalein.
   - **Kharcha:** Pakistan ka aik SMS **$0.20**, roz ke pehle 10 SMS free (cloud.google.com/identity-platform/pricing, 26 Dec 2026 ko dekha). Account wale customer ko SMS nahi jata.
4. **Budget alert** Google Cloud > Billing mein lagayein.
5. **Purane tracking records.** Firestore > Time-to-live > collection `trackingLimits`, field `expireAt`.
6. **Vercel** par naya project: Root Directory `website`, aur "Include files outside the root directory" on. Environment variables:

| Naam | Value |
| --- | --- |
| `SITE_URL` | `https://aap-ka-domain` |
| `WEBSITE_APP_ID` | qadam 1 ki App ID |
| `APP_CHECK_KEY` | qadam 2 ki site key |
| `SHOW_IN_GOOGLE` | `yes`, lekin **sab se aakhir mein** |

App ke links ke liye do aur naam `MOBILE_APP.md` mein hain. In mein se koi secret nahi. Vercel Pro $20 mahina hai; free plan ki hadein hain aur had guzarne par website ruk sakti hai (vercel.com, 26 Dec 2026). Shuru karne se pehle Vercel ki terms mein business website ki ijazat dekh lein.

7. **Aik asli test order** apne phone se dein, admin panel mein 🌐 Website badge dekhein, phir cancel karein.
8. **Policies parhein:** Refund, Terms, Privacy app ke text se banaye gaye hain. Yeh aap ke waade hain, is liye khud parh kar theek karein.

**Apna domain, DNS, HTTPS, aur kharabi par purana version wapas lana:** `DOMAIN.md`.

## Google mein lana

Poori guide, lafz aur malik ke kaam: `GOOGLE.md`.

1. `SHOW_IN_GOOGLE` = `yes` kar ke dobara deploy karein. Is se pehle website Google se chhupi rehti hai.
2. [Search Console](https://search.google.com/search-console): apna domain add karein, phir Sitemaps mein `sitemap.xml` likhein.
3. [Google Business Profile](https://business.google.com): "Bakery" chunein. Naam, address, phone aur timings **bilkul wahi** likhein jo Settings mein hain, aur website ka link dein. Asli photos lagayein. Reviews sirf asli customers se; badle mein discount na dein.

## Instagram aur Facebook ke link

Link ke aakhir mein `?utm_source=instagram&utm_campaign=eid` lagayein. Order ke saath save ho jata hai ke customer kahan se aaya.

## Check

`npm run crawl website` (Java 25 chahiye) har page phone aur computer ke size mein kholta hai, har button dabata hai, guest, customer aur custom cake ka poora order karta hai, aur slow 4G par raftar naapta hai. Hadein: bara hissa 2.5 second, hilna 0.1, button 200 ms.

## Abhi nahi hai

- Coupon: Stage 7.
- Link se app ka khulna: code tayyar hai, domain aur store ki chabi chahiye (`MOBILE_APP.md`).
- Online payment: gateway ka faisla baqi hai (`PAYMENTS.md`).
