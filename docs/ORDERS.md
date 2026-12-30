# Orders ka naya nizam (Stage 2)

Website, app aur admin panel sab aik hi server function se order bhejte hain: `placeOrder` (`functions/orders.js`).
Server khud qeemat, discount, delivery fee, stock, status, number aur source tay karta hai. Phone ya browser ki bheji hui qeemat par yaqeen nahi karta.

## Order kahan se aaya

| Badge | Matlab |
|---|---|
| 🌐 Website, 🤖 Android, 📱 iPhone | Server ne App Check se pakka kiya |
| 💬 WhatsApp, 📞 Phone, 🏪 Walk-in | Bakery ne **Add Order** se khud likha |
| ❔ Android (not verified) | App ne aisa kaha, server pakka nahi kar saka |
| 🕰️ Purana order | Stage 2 se pehle ka, ya purani app ka. Andaza nahi lagaya jata |

**Abhi asal app ke orders "not verified" aayenge**, jab tak Stage 4/5 mein app Play Store / App Store ID ke saath App Check mein register nahi hoti. Website ki asal ID Stage 3 mein `functions/source.js` mein jayegi.

## Kuch usool

- Number (`AB-1001` se shuru) sab sources ke liye aik hi silsila hai. Custom request ka number us ke order ko bhi milta hai.
- Double-click ya kharab internet: har order ki apni key hoti hai, is liye dobara bhejne par wohi order wapas milta hai.
- Order "New" rehta hai jab tak bakery mein koi usay khol na le.
- Aik account (aur aik na-tasdeeq shuda number) roz 10 order de sakta hai. Bakery ke apne likhe orders par hadd nahi.
- Advance server tay karta hai (Settings > Advance Payment). Paise sirf bakery confirm karti hai: `SECURITY.md`.
- History (kis ne, kya, kab) koi nahi badal ya mita sakta, Owner bhi nahi.
- CSV export sirf Owner ke liye hai, kyun ke us mein customers ke number hain.
- Stock abhi sirf "hai / nahi hai" dekha jata hai, ginti kam nahi hoti. Delivery ke ilaqay, slot ki had aur tayyari ka waqt: `PAKISTAN.md`.

## Live karne se pehle

1. **Blaze plan**: Cloud Functions is ke baghair deploy nahi hotin. Har mahine 20 lakh calls muft hain, phir $0.40 fi 10 lakh (https://firebase.google.com/pricing, 26 Dec 2026 ko dekha). Card lagana parta hai; Google Cloud mein "budget alert" zaroor lagayein. Alert sirf batata hai, kharcha rokta nahi.
2. **Region**: tay ho chuka: Mumbai (`asia-south1`), kyun ke asal aur staging dono databases wahin hain.
3. Tarteeb: `GO_LIVE.md`.

## Aakhri qadam: purani app band karna

Jab customers ke paas naya app ho, `firestore.rules` mein `oldAppMayOrder()` ko `false` karein aur rules publish karein. Us ke baad order sirf server bana sakta hai. Is haalat ka test pehle se maujood hai (`tests/rules/orders.test.js`).

## Tareekh, tayyari ka waqt aur guest (30 December 2026)

- Kitne din pehle, kitne ghante tayyari, band din, roz ke zyada se zyada order: admin panel > Settings. Khali ho to `USUAL` (`functions/delivery.js`) lagta hai. Server har order par khud check karta hai.
- Bakery ke apne likhe hue order (phone, walk-in) par yeh hadein nahi lagtin, lekin woh din ki ginti mein aate hain.
- Naya status `awaiting_confirmation`: guest ka order. Call ya WhatsApp ke baad status "Confirmed" karein.
- Order ke naye khane: `confirmBy`, `depositReportedAt`, `depositReportedBy`.
