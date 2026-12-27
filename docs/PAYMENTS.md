# Payments (Stage 6)

Abhi yeh tareeqe chalte hain, **bina kisi gateway ke**:

| Tareeqa | Kaise |
|---|---|
| Cash on Delivery | Hamesha rahega. Pickup order par ab "Cash at Pickup" likha aata hai |
| Advance | Customer bank, Raast, JazzCash ya Easypaisa se bhejta hai. Bakery apna account dekh kar confirm karti hai |

## Rozana istemal

- **Paise aaye:** Orders > order > **Confirm a Payment**. Pehle apna account dekhein. Screenshot saboot nahi hai.
- **Order deliver hua:** status "Delivered" karte hi panel poochta hai ke baqi cash mila ya nahi. OK se cash hisaab mein likha jata hai.
- **Cancel ke baad paise aaye:** **Money Arrived After Cancelling**. Phir yeh "Give money back" ban jata hai.
- **Paise wapas karna (sirf malik):** order cancel ya delivered ho, phir **Give Money Back**. **Panel khud paise nahi bhejta.** Pehle aap bank ya wallet se bhejein, usi account mein jahan se aaye thay, phir yahan likhein. Customer ko app mein khabar jati hai.
- **Ghalti se likha:** malik **Remove** dabaye. Line mit-ti nahi, kati hui nazar aati hai. Pehle wapsi wali line hatayein, phir payment wali.
- **Rozana hisaab (sirf malik):** **Payments** page. Har din aur har tareeqe ka: kitna aaya, kitna wapas gaya, kitna bacha. Shaam ko bank, wallet aur cash box se milayein. Excel ke liye **Export CSV**.

| Payment ka haal | Matlab |
|---|---|
| Advance needed | Advance abhi nahi aaya |
| Not paid / Part paid / Paid | Kuch nahi / kuch hissa / poora |
| Give money back | Order cancel hai lekin customer ke paise aap ke paas hain |
| Refunded | Paise wapas ho gaye |

## Andar se (programmer ke liye)

- Sirf `functions/payments.js` likhta hai: `confirmPayment`, `refundPayment` (malik), `cancelPayment` (malik). Har kaam aik transaction mein, `key` ki wajah se do click se do lines nahi bantin.
- Order par: `advancePaid` = bill mein gina gaya, `moneyHeld` = bakery ke paas is waqt, `refunded` = wapas gaya. Lines: `orders/{id}/payments`.
- Cancelled order ki wapsi `advancePaid` bhi kam karti hai. Delivered order par bill "paid" hi rehta hai.
- Haal ka hisaab: `src/utils/payment.js`. Payments page `collectionGroup('payments')` parhta hai. Is ko **index** chahiye: `firestore.indexes.json`. Emulator index ke baghair bhi chalta hai, asli database nahi.

Functions deploy hone ke baad, index aur rules (pehle staging):

```
npm run firebase -- deploy --only firestore --project staging
```

## Kaunsa gateway? (27 Dec 2026 ko dekha gaya)

| | Safepay | PayFast | JazzCash / Easypaisa |
|---|---|---|---|
| State Bank ki list (2 Sep 2026) | Hai, chal raha hai | Hai (Premier Payfast), chal raha hai | Is list mein nahi. Status SBP se confirm nahi kiya |
| Card fee | 2.9% + Rs 30, tax alag | Official site khul nahi saki. Doosri sites: ~2.95% (pakka nahi) | Official fee nahi mili |
| Wallet / Raast fee | 1.5% / 1% | Pakka nahi | Nahi mili |
| Shuru ya mahana fee | Nahi | Pata nahi | Pata nahi |
| Paise kab | Aam tor par agle kaam ke din, kabhi do din | Pakka nahi | Pata nahi |
| Kaghzat | CNIC, bank ka account certificate, NTN. Company register hona zaroori nahi | Pata nahi | Pata nahi |
| Wapsi | Dashboard se. Wapsi ki fee likhi nahi mili. Bank jhagra (dispute): Rs 3,000 | Pata nahi | Pata nahi |
| Website aur React Native | Dono, apna hosted page | Pata nahi | Hosted page (JazzCash) |

Zaraye: State Bank `sbp.org.pk/assets/document/List-PSOs-PSPs.pdf`, Safepay `getsafepay.pk/pricing` aur un ki help site (Safepay ke aik purane article mein card fee 2.5% likhi hai, is liye **likhit quote lein**).

**Meri raye: Safepay.** License hai, qeemat khuli likhi hai, shuru ki fee nahi, aur kaghzat aik chhoti bakery de sakti hai. Misaal: PKR 5,000 ka card payment = PKR 145 + 30 = **PKR 175** + tax. Raast se wohi = PKR 50 + tax. Seedha apne bank mein Raast advance (jaisa abhi hai) gateway fee ke baghair hai, is liye woh bhi rahe.

Gateway lagane ke qaide: card number aur PIN sirf gateway ke apne page par. Payment tab "paid" jab hamara server signature, raqam, currency, order aur transaction ID check kare; browser ka "success" page saboot nahi. Secret key sirf Secret Manager mein. Pehle un ka sandbox (test), aur signature ka sahi tareeqa wahin pakka karna hai: un ke docs is mein saaf nahi.

## Store ke qaide (27 Dec 2026)

Cake asli cheez hai, is liye bahar ka payment theek hai aur in-app purchase nahi chahiye: Apple App Review Guidelines 3.1.3(e); Google Play Payments policy (support.google.com/googleplay/android-developer/answer/9858738), section 3.

## Abhi ki hadein

- Order ki baqi raqam se zyada paisa likha nahi ja sakta. Customer zyada bhej de to farq khud wapas karein.
- Dashboard ki "Revenue" orders ki qeemat hai, wapsi us se kam nahi hoti. Asli paisa **Payments** page par hai.
- Jo payment kisi ne confirm nahi ki, woh hisaab mein nahi aati. Purane orders ka cash bhi nahi.
- Online (card) payment abhi nahi: gateway ka faisla aur account malik ka kaam hai.
