# Pakistani features (Stage 7)

Aik dafa admin panel mein bharein, app aur website dono khud dikhate hain. Qeemat, slot ki hadd aur tayyari ka waqt **server** check karta hai.

## Kahan bharna hai

| Cheez | Kahan | Customer ko kya milta hai |
|---|---|---|
| Ilaqay aur un ke charges | Settings > **Delivery Areas and Charges** | Checkout par ilaqa chunta hai, charges foran nazar aate hain. "Free From" khali = kabhi free nahi |
| Waqt (slots) aur had | Settings > **Time Slots** | Sirf khali waqt chun sakta hai. Had poori hote hi "Full" |
| Custom cake ki tayyari | Settings > **Preparation Time of Custom Cakes** | Is se pehle ki tareekh nahi chalti. Khali = 24 ghantay |
| Har product ki tayyari | Products > **Preparation Time in Hours** | "This order needs 24 hours", jaldi ka order ruk jata hai (0 se 120 ghantay) |
| Ajza, allergy, eggless, halal | Products > wahi form | Product ke page par. Jo khali hai woh "nahi hai" nahi likha jata |
| Landmark aur map pin | Customer khud deta hai | Order mein **Open map**, aur delivery slip par landmark |
| WhatsApp par order ki khabar | Order > **Message to customer** | Sirf jis ne checkout par tick kiya, ya khud WhatsApp par order diya |
| Offers ki ijazat | Users page: "Wants offers on WhatsApp" | Customer account mein on/off karta hai. Shuru mein off |

- Ilaqay khali hon to poore Muzaffargarh ka aik charge: PKR 300, kabhi free nahi (malik ka faisla, 30 Dec 2026). Settings > **Delivery Charge (PKR)** aur **Free Delivery From (PKR)** se badalta hai. Slots khali hon to app mein waqt likha jata hai.
- Haath se likhe order (**Add Order**) mein staff bhara hua slot ya list se bahar ka ilaqa bhi le sakta hai. Yeh jaan boojh kar hai.
- WhatsApp button message likh kar deta hai, **Send aap dabate hain**. Khud ba khud kuch nahi jata. Rider ke liye **Send to rider**.
- Slot ki had us din ke cancelled orders nahi ginti.

## Sach likhne ke qaide

- **Eggless / Halal** sirf tab tick karein jab har cheez (cream, gelatin, essence, sprinkles bhi) aisi ho. "Eggless" aur "Egg" saath nahi chalte.
- **Halal ka logo kabhi na lagayein.** Pakistan Halal Authority ne 15 Dec 2026 ko "One Country, One Mark" ka notice diya: halal products banane walon ko 90 din mein licence ki darkhwast deni hai (aik khulase ke mutabiq 15 March 2027 tak). Yeh saaf nahi likha ke ghar ki ya chhoti bakery, ya sirf lafz "Halal", is mein aata hai ya nahi. **PHA se pooch lein** (pakistanhalalauthority.gov.pk). Jawab tak "Halal ingredients" ka tick khali chhorna sab se mehfooz hai.
- **WhatsApp** (business.whatsapp.com/policy, 1 Jan 2026 wali): offers ke liye alag ijazat, aur "stop" kehne wale ko dobara nahi. Dekha gaya: 27 Dec 2026.

## Visits ki report

Dashboard > sources wali report ke neeche **From Visit to Order**: visit, product, cart, checkout, order, dobara order, cancelled. Aik table source ke hisab se, aik is hisab se ke log kahan se aaye.

- Sirf rozana ginti hai (`visitCounts/{tareekh}`): naam, number, IP, cookie ya phone ki pehchan mehfooz nahi hoti. Jis browser mein "do not track" on ho woh nahi gina jata.
- Yeh **visits** hain, log nahi. Andaza hai, bank ka hisab nahi. Koi shararat se ginti barha sakta hai, is liye paison ke faisle orders par karein.
- WhatsApp, phone aur walk-in ki visits nahi hotin ("–").
- "Kahan se aaye" link ke aakhir se pata chalta hai: `?utm_source=instagram`. Naam: `google`, `instagram`, `facebook`, `tiktok`, `whatsapp`, `box`. Tayyar links `MARKETING.md` mein.

## Live karne ki tarteeb

1. Rules, functions aur admin panel **saath** (`GO_LIVE.md`). Purane rules naye pate ke khanay (landmark, ilaqa) mana kar denge.
2. Phir naya app aur website.
3. Ilaqay aur slots **sab se aakhir** mein bharein. Purani app inhein nahi janti aur us ke order ruk jayenge. Zaroorat ho to Settings > app wale hisse se update lazmi karein.

## Andar se (programmer ke liye)

- Hisab do jagah hai aur aik jaisa rehna chahiye: `functions/delivery.js` aur `customer-app/src/utils/delivery.js`. Test dono ko milata hai.
- Inkar ki wajah `details.reason` mein: `choose-area`, `choose-slot`, `slot-full`, `too-soon`. Slot ki ginti order ke transaction ke andar hai.
- Map link sirf Google Maps ka: `readMapLink`. Jumlay: `customer-app/src/utils/shopWords.js`.

## Aage kya? (abhi nahi banaya)

Pehle asal customers ki raye lein. "Mehnat" mera andaza hai: chhoti, darmiyani, bari.

| Tarteeb | Feature | Mehnat | Faida | Dhyan |
|---|---|---|---|---|
| 1 | Tayyar cake ki tasveer delivery se pehle | Chhoti | Jhagre kam, khushi zyada. Reels ka maal bhi | Customer ki ijazat ke baghair post nahi |
| 2 | Eid, Ramzan, Mother's Day, shaadi collections | Darmiyani | Sab se zyada order in dinon mein. Pehle se order, had ke saath | Had zaroori, warna kitchen phans jata hai |
| 3 | Birthday / anniversary reminder | Darmiyani | Aik customer har saal wapas | Alag ijazat. Tareekh account ke saath delete ho |
| 4 | Coupons aur referral | Darmiyani se bari | Naye customers | Fraud ki had: aik number, aik dafa; kam se kam order; aakhri tareekh |
| 5 | Gift order (naam, paigham, qeemat chhupi) | Chhoti se darmiyani | Bahar rehne wale Pakistani | Un ke liye online payment chahiye |
| 6 | Urdu zaban | Bari | Zyada log, zyada bharosa | Har page aur har naya jumla do dafa |
| 7 | Corporate order | Darmiyani | Baray order | Pehle WhatsApp par haath se chala kar dekhein |
| 8 | Loyalty points | Bari | Dobara order | Points aik qarz hain. "Repeat orders" dekh kar faisla |

**Meri raye:** launch ke baad 1 aur 2.
