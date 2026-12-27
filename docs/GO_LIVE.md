# Launch: live karne ki tarteeb (Stage 10)

**Tarteeb: backup > functions > rules > admin panel > website > app.** Aik waqt mein aik qadam. Har qadam se pehle Claude aap se poochega. Har qadam ke baad:

```
npm run check:live -- production https://WEBSITE https://ADMIN
```

Yeh sirf dekhta hai, kuch likhta nahi. Website abhi na ho to uska pata na likhein. `WRONG` aaye to **aage na barhein**.

Din: Mangal ya Budh, subah. Jumma, Eid ya bare order wale din nahi.

## 0. Shuru se pehle (sirf malik)

| ✓ | Kaam | Kahan |
|---|---|---|
| | Apna **Owner role** laga hua ho; **doosra Owner** bhi ho | Firestore > `users`; phir Users page |
| | **Blaze plan** on, card khud lagayein | Firebase > Upgrade |
| | **Budget alert** $5, $10, $20. Yeh sirf email karta hai, kharcha **nahi rokta** | Google Cloud > Billing > Budgets & alerts |
| | SMS **sirf Pakistan**, aur baqi security settings | `SECURITY.md` > Console ki settings |
| | Staging par yehi 6 qadam pehle chal chuke hon | `DATABASES.md` |
| | Asli phone par checklist | `Phone_Checklist.pdf` |
| | Settings bhari hon: phone, WhatsApp, pata, waqt, food licence | Admin > Settings |
| | 4 sample reviews **Reject** | Admin > Reviews |
| | Apni khud ki cake ki tasveerein | Admin > Products |

## 1. Backup

1. Rozana aur hafta-war backup lagayein: `BACKUP.md`. Pehla backup banne tak ruken (aglay din).
2. Code GitHub par push ho aur "Checks" hari hon.
3. Abhi wale live rules ka text aik file mein rakh lein: Firebase > Firestore > Rules > sab copy.

**Wapsi:** is qadam mein kuch badalta nahi.

## 2. Functions

1. `functions/.env` mein likhein (yeh file git mein nahi jati, is mein koi password nahi):

```
SITE_URL=https://WEBSITE
```

2. Website ki App ID `functions/source.js` mein: `WEBSITE.md`.
3. Index pehle, kyun ke banne mein kuch minute lagte hain. Phir functions:

```
npm run firebase -- deploy --only firestore:indexes --project production
```
```
npm run firebase -- deploy --only functions --project production
```

4. Backup dekhne ki ijazat: Google Cloud > IAM > `alizay-baking@appspot.gserviceaccount.com` > role **Cloud Datastore Backups Viewer**. Is ke baghair "Backup" hamesha laal rahega.

Purana admin panel aur purani app chalte rehte hain. `onOrderStatusChanged` delete karne ko pooche to haan: ab notification doosri function bhejti hai.

**Wapsi:** pichla code wapas deploy karein, ya function hata dein:

```
npm run firebase -- functions:delete placeOrder requestCustomOrder --region asia-south1 --project production
```

Website ya naya app live ho chuka ho to `placeOrder` **na hatayein**: order ruk jayenge. Us waqt pichla code deploy karein.

## 3. Rules

**Qadam 3 aur 4 aik sath, thore rush wale waqt mein.** Beech mein purana panel order ka status nahi badal sakta.

```
npm run firebase -- deploy --only firestore:rules --project production
```

Naye rules lagne mein **kai minute** lag sakte hain (Google ke mutabiq). 5 minute baad `check:live` chalayein.

**Wapsi:** qadam 1 mein rakhi hui file ka text wapas paste kar ke Publish. **`allow read, write: if true` wale rules kabhi wapas na layein.**

## 4. Admin panel

**Faisla (malik, 27 Dec 2026): hamara version bunyaad hai.** Un ke features launch ke baad aik aik kar ke, test ke sath: promo codes, PDF invoice, JazzCash, phir baqi. `main` par jane ka tareeqa: apni branch mein `git merge -s ours origin/main` (un ki history rehti hai, files hamari), phir Pull Request. Us se pehle `git fetch`: naye commits aaye hon to pehle dekhein.

Wajah: GitHub ke `main` par 5 commits hain (ecoversalhub, 22 aur 23 October 2026) jo is kaam mein **nahi** hain: promo codes, JazzCash, Easypaisa screenshot, Analytics, AI cake designer, PDF invoices, Storage. Dono ka `placeOrder`, rules aur admin login (wahan `admins` collection, yahan `users.role`) alag hai, is liye dono sath nahi chal sakte aur merge seedha nahi hota. Force push kabhi nahi. Un ka kaam `fix/security-loopholes` branch mein bhi mehfooz hai.

GitHub par `main` mein merge karein; Vercel khud live karta hai. Panel refresh karein, login karein, aik order ka status badal kar dekhein.

**Wapsi:** Vercel > project > **Instant Rollback**, aur sath hi qadam 3 ki wapsi (dono aik doosre ke sath chalte hain). Muft Vercel plan sirf **aik** qadam peeche ja sakta hai, aur wapsi ke baad naya code khud live nahi hota jab tak rollback khatam na karein.

## 5. Website

`WEBSITE.md` ke qadam. `SHOW_IN_GOOGLE` abhi **na** lagayein.

**Wapsi:** Vercel > Instant Rollback. Order rokne hon to Settings mein WhatsApp number rehne dein aur website project **Pause** karein.

## 6. App

Pehle Google ka closed test, phir store: `STORES.md`. Naya app functions ke **baad** hi dein.

**Wapsi:** store se nikla hua app phone se wapas nahi aata. Is liye: Settings > Mobile App > **Maintenance**, phir theek version (number bara kar ke). Update par: Play Console > Halt rollout.

Sab customers ke paas naya app aa jaye to: ilaqay aur slots bharein (`PAKISTAN.md`), phir purani app band karein (`ORDERS.md`, aakhri qadam).

## Teen asli chhote order

Aap khud, apne number se, sab se sasti cheez. Note mein TEST likhein.

| Kya dekhein | Website | Android | iPhone |
|---|---|---|---|
| Admin mein foran aaya, awaz hui | | | |
| Nishan sahi: Website / Android / iPhone. App par App Check lagne tak "not verified" theek hai | | | |
| Total wahi jo customer ne dekha | | | |
| Status badla, phone par khabar aayi | | | |
| Raast se PKR 10 advance: **Confirm a Payment**, order par "paid" | | | |
| Cancel kiya, paise bank se wapas bheje, **Give Money Back** likha | | | |
| Payments page ka hisab 0 par wapas | | | |

## Khabar kaun dega

Do alag nizam: hamara apna (har 15 minute, `functions/watch.js`) aur Google ka. Hamara band ho jaye to Google phir bhi bolega.

| Masla | Hamara: app ki notification + Dashboard > **System Check** | Google: email |
|---|---|---|
| Website band | 3 koshish ke baad, raat ko bhi. Theek hone par bhi batata hai | Uptime check |
| Order ya payment fail (system ki kharabi) | Raat ko bhi | |
| Naya order 2 ghante se kisi ne nahi khola | 9 se 22 baje | |
| Cancel order ke paise 24 ghante se wapas nahi hue | 9 se 22 baje | |
| App mein 20 se zyada errors aik din mein | 9 se 22 baje | Play Console > Android vitals |
| Achanak bohat zyada log | 9 se 22 baje | |
| Kharcha | (nahi dekh sakta) | Budget alert |
| Backup 30 ghante se purana | 9 se 22 baje | |

**Lagana:**

1. Owner apne phone ki app mein Owner wale account se login kare aur notifications ki ijazat de. **Is ke baghair phone par khabar nahi aayegi**, sirf admin panel mein.
2. Google Cloud > Monitoring > **Uptime checks** > Create: HTTPS, website ka pata, har 5 minute, email channel. Mahine ki 10 lakh checks muft; 5 minute par aik website lag bhag 27,000 se 54,000 leti hai.
3. **Azmayein:** uptime check mein ghalat pata likh kar dekhein ke email aati hai, phir theek kar dein. Jo khabar azmayi nahi, us par bharosa na karein.

Hamari nigrani ka kharcha: aik schedule, aur Google har billing account ko 3 muft deta hai (phir $0.10 mahina).

## Pehla hafta: ahista

| Din | Kaun | Had |
|---|---|---|
| 1 | Aap khud: teen test order | |
| 2 se 4 | 5 se 10 jaan pehchan wale. Link WhatsApp par | Har slot 2 order |
| 5 se 7 | Purane customers | Har slot 3 se 4 |
| 8 | Sab: `SHOW_IN_GOOGLE` = `yes`, Instagram, `MARKETING.md` hafta 1 | Kitchen jitna utha sake |

Had: Settings > Time Slots. **Slots purani app nahi janti**: jis customer ke paas purani app ho us ka order ruk jayega.

**Ruk jayein agar:** aik bhi order gum ho, total ghalat ho, kisi ko doosre ka data dikhe, ya System Check par orders laal ho. App: Maintenance on; orders WhatsApp par; phir `INCIDENT.md`.

## Sources (27 December 2026)

[Scheduler ki qeemat](https://cloud.google.com/scheduler/pricing), [Monitoring ki qeemat](https://cloud.google.com/stackdriver/pricing), [Uptime checks](https://docs.cloud.google.com/monitoring/uptime-checks), [Budgets](https://docs.cloud.google.com/billing/docs/how-to/budgets), [Vercel rollback](https://vercel.com/docs/instant-rollback), [Backups](https://firebase.google.com/docs/firestore/backups), [Functions](https://firebase.google.com/docs/functions/manage-functions), [Rules](https://firebase.google.com/docs/rules/manage-deploy). Monitoring ki email muft hai ya nahi, page par saaf nahi likha tha.
