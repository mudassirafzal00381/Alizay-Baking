# Testing (Stage 8)

Phone par chalne wali checklist: [Phone_Checklist.pdf](Phone_Checklist.pdf) (print karein; asal file `phone-checklist.html`). App ki lambi list: [MOBILE_APP.md](MOBILE_APP.md).

Neeche ki har cheez computer par, nakli (emulator) database par test hui hai. **Asli phone, asli SMS aur online test database (staging) par poora order abhi test nahi hua.** Us ke liye staging par Blaze plan chahiye.

## Poora safar

`tests/local/journey.test.js`: website, Android aur iPhone ke naam se order, admin panel mein foran nazar aana, status badalna, customer ko khabar, delivered, review, aur review ka Approve hone tak chhupa rehna. Yeh server aur database ka asal code hai, lekin phone ki screen nahi, aur notification phone tak pohanchna is mein shamil nahi.

## Mushkil halaat

| Halat | Kya hota hai | Test |
|---|---|---|
| Khali cart | Order nahi lagta | `tests/functions/orders.test.js`, `tests/mobile/checkout.test.js` |
| Aakhri jagah par kai log | 4 jagah, 10 log: theek 4 order, 6 ko "slot full" | `npm run test:load` |
| Checkout ke dauran qeemat badle | Naya total dikhta hai, phir dobara poochta hai | `tests/functions/orders.test.js` |
| Ghalat mobile number, guzri tareekh | Order nahi lagta | `tests/functions/orders.test.js` |
| Slot bhara hua | "Slot full" | `tests/functions/delivery.test.js`, `npm run test:load` |
| Bakery band, ya waqt guzar gaya | Order nahi lagta (**Stage 8 mein theek hua**) | `tests/functions/delivery.test.js`, `tests/mobile/delivery.test.js` |
| Coupon | Coupon ka feature hai hi nahi. Koi bheje to server mana karta hai | `tests/functions/orders.test.js` |
| Bohat bari ya nakli tasveer | Server mana karta hai | `tests/functions/orders.test.js`, `tests/functions/security.test.js`, `tests/rules/` |
| Button do dafa, ya internet beech mein band | Aik hi order | `tests/local/server.test.js`, `tests/mobile/checkout.test.js` |
| Payment ho gayi, app band ho gayi | Online payment abhi nahi hai. Advance bakery khud apne account mein dekh kar likhti hai, is liye app band hone se kuch nahi khota | `tests/functions/payments.test.js` |
| Staff Owner ka kaam kare | Database aur server dono mana karte hain | `tests/rules/` |
| Server mein kharabi, website band, backup nahi | Malik ko din mein aik dafa khabar (**Stage 10**) | `tests/functions/watch.test.js`, `tests/local/server.test.js`. Asli website, asli backup aur phone ki ghanti par abhi nahi azmaya |
| Aadhi raat, maheene aur saal ka aakhri din (Pakistan time) | Sahi din | `tests/functions/delivery.test.js` |

## Eid ka rush (27 December 2026, is computer par)

`npm run test:load`, lag bhag 1 minute.

| Rush | Nateeja |
|---|---|
| 1 order | 0.2 second |
| 30 order 20 second mein | Sab lage, sab se dheema 0.3 second |
| 15 order aik hi second mein | Sab lage, sab se dheema 7.3 second |
| 30 order bilkul aik lamhe mein | Sab lage, alag number, sab se dheema 29 second |

Wajah: order number aik hi ginti se aata hai (AB-1001, AB-1002), is liye aik lamhe ke order qatar mein lagte hain. Yeh emulator ke number hain; online raftaar alag hogi aur staging par napni hai.

## Kharcha (andaza)

Rates jo 27-28 December 2026 ko dekhe. Firestore: https://cloud.google.com/firestore/pricing, default region; aap ki region ka rate alag ho sakta hai. Functions: https://firebase.google.com/pricing. SMS: https://cloud.google.com/identity-platform/pricing (26 December).

Farz kiya: Eid ke rush ka aik din, 300 order, 3,000 log menu dekhein, har dafa 100 cheezein parhein aur 3 MB tasveerein, aadhe order baghair account ke.

| Cheez | Hisab | Aik din |
|---|---|---|
| Database parhna | 3,40,000, jis mein 50,000 muft; $0.03 fi lakh | $0.09 |
| Database likhna | 4,500; 20,000 muft | $0 |
| Functions | maheene ki 20 lakh calls muft | $0 |
| Tasveerein | lag bhag 9 GB; maheene ke pehle 10 GB muft, phir $0.12 fi GB | $0 se $1.10 |
| **SMS code** | 150, jis mein 10 muft; $0.20 fi SMS | **$28** |

Yaani asal kharcha SMS hai. Kam karne ka tareeqa: customer ko app ya account ki taraf laayein, wahan SMS nahi lagta. Robots SMS na mangwayein, is liye App Check aur "sirf Pakistan" wali had pehle lagni chahiye ([SECURITY.md](SECURITY.md)).

## Parhna aur screen reader

`npm run crawl` ab har safhe par dekhta hai ke har button ka naam hai (nabeena log ke liye) aur, app aur website par, likha hua parha ja sakta hai (WCAG AA: 4.5, bare lafz 3). Tasveer ya rangon ke upar likha hua computer nahi naap sakta, wo aankh se dekhna hai. App ke yeh safhe chhote phone par naape jate hain.

## Maloom choti kamiyan (khuli)

1. Bakery ke gulabi button par safed likha hua 3.1 hai, achha 4.5 hota hai. Yeh brand ka rang hai, is liye nahi badla. Admin panel ke kuch hare, laal aur gulabi lafz bhi halke hain.
2. Stock sirf "hai" ya "khatam" hai, ginti nahi. "Aakhri cake do logon ne liya" se sirf slot ki had bachati hai.
3. Aik din ki chutti (Eid) lagane ka button nahi. Abhi ka tareeqa: Settings > Mobile App se app rokein; website par slots hatane hon ge.
4. Admin panel har dafa saare order parhta hai. Lag bhag 2,000 order se pehle ise sirf naye order parhne wala banana hai, warna dheema aur mehnga hoga.
5. Bohat se order aik hi second mein hon to kuch second intezar.
6. Asli phone, asli SMS, asli notification, iPhone aur staging par poora safar: test nahi hue.
