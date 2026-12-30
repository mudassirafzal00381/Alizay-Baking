# Security aur fraud se bachao (Stage 5)

Jaiza 27 December 2026 ko hua, sirf is computer ke Firebase emulator aur test data par. Asal bakery par koi hamla nahi azmaya gaya.
Hack ho jaye to: [`INCIDENT.md`](INCIDENT.md).

**Koi system "hack-proof" nahi hota.** Neeche likha hai kya band hua, kaise pakka kiya, aur kya abhi khula ya un-tested hai.

## Kya mila

| # | Khatra | Darja | Saboot (hamla) | Hal | Test |
|---|---|---|---|---|---|
| 1 | Customer "tasveer" ki jagah chhupa program bhej sakta tha. Tasveer kholne par Owner ka login chori ho jata | High | Asli Chromium mein login wapas aa gaya | Sirf asli photo (PNG, JPG, WebP, GIF): panel, rules aur server teeno jagah | `admin/security`, `rules/attacks`, `functions/security` |
| 2 | Sirf password chori hone par poora admin panel khul jata | High | Password se orders aur customers parhe | Do-qadmi (2-step) login. Rules aur server bhi doosra qadam maangte hain | `rules/attacks` "stolen password" |
| 3 | Purane packages mein maloom khatre (7 critical, 25 high) | High | `npm audit` | Packages update. Ab critical/high 0 | GitHub check "security" |
| 4 | Aik account hazaron orders, messages ya reviews bhej sakta tha | Medium | 11waan order bhi qabool | 10 orders aur 10 custom requests roz; ghante mein 120 se zyada likhne par aik ghanta band | `functions/security`, `rules/attacks` |
| 5 | Naya Owner ban jaye to kisi ko khabar nahi | Medium | Database mein role badla, koi nishan nahi | Har tabdeeli par dastkhat (kis ne, kab), tamam Owners ko khabar. Nikale gaye bande ke login foran khatam | `functions/security`, `local/server` |
| 6 | Profile, chat, review aur notification mein kuch bhi, kitna bhi bara likha ja sakta tha; kisi aur ka email bhi | Medium | 56 test purane rules par fail | Har khane ki qisam aur hadd | `rules/attacks` |
| 7 | Staff customer ka message ya review badal sakta tha | Medium | Review ka text badla | Ab sirf "dekha" aur "dikhao / chhupao" | `rules/attacks` |
| 8 | Browser ko koi hidayat nahi thi ke kaun sa program chalaye | Medium | Header maujood nahi tha | Website aur panel par CSP aur doosre headers | `website/security`, crawl |
| 9 | Nakli card payment wala purana code server par | Low | Koi istemal nahi | Nikal diya | `functions/triggers` |

Jo hamle **pehle se nakaam** thay aur ab bhi hain: doosre ka order parhna, khud Owner banna, qeemat ya total badalna, order number ka andaza lagana, order par jhoota source, naam aur chat mein script. Coupon abhi hai hi nahi (Stage 7), is liye uska hamla azmaya nahi ja saka.

Purane rules par 165 mein se 56 naye tests fail hote hain, naye rules par sab pass: yehi saboot hai ke tests asli hain.

## Lists ke mutabiq

**OWASP Top 10**

| Mauzu | Haal |
|---|---|
| Access control | Rules aur server har cheez dobara check karte hain (#5, #6, #7) |
| Ghalat settings | Headers (#8). Console ki settings neeche: malik ka kaam |
| Packages / supply chain | #3, har push par check |
| Encryption | Firebase aur Vercel HTTPS dete hain; HSTS on. Phone par login encrypted store mein nahi (neeche "Abhi baqi") |
| Injection | #1, #8. React text ko text hi dikhata hai; test maujood |
| Design | Limits, advance, risk signs |
| Login | #2, khud sign-out, naye device ki khabar |
| Data ki sachai | Server total ginta hai; paise sirf server likhta hai |
| Logs aur alerts | Order history, "Access and Logins", app errors |
| Errors | Server ki andar ki ghalti customer ko nahi dikhti |

**OWASP API Top 10:** doosre ka object, login, field-level access, had se zyada istemal, admin function, business flow (fake orders), settings, purani API (`oldAppMayOrder`) dekhe gaye. Server kisi bheje hue URL ko nahi kholta, is liye SSRF ki jagah nahi. Bahar ki sirf aik API hai: Expo push.

**MASVS (app):** data store, network, login, permissions, code aur privacy sirf code parh kar dekhe gaye. Asli phone par nahi. Root/jailbreak ki rok aur certificate pinning nahi lagayi: paise ka faisla server karta hai, app nahi.

## Rozana istemal

- **Paise aaye:** Orders > order > **Confirm a Payment**. Pehle apna bank ya wallet khud dekhein. **Screenshot saboot nahi hai.** Wohi Transaction ID dobara aaye to panel khabardar karta hai aur pehle wale order ka number batata hai. Kis ne confirm kiya, likha rehta hai. Hatana sirf Owner kar sakta hai, aur line phir bhi dikhti hai.
- **⚠️ Check:** order par shak ki wajah: total ghalat, pehle kai cancel, aik number kai naam, bohat bara order, pehla order aur number confirm nahi. Yeh sirf ishara hai, koi khud ba khud band nahi hota. Phone kar ke **I have called this number** dabayein.
- **Advance:** Settings > Advance Payment. Pehle official accounts likhein, phir percent aur kis raqam se. Meri raye: 50%, PKR 5,000 se, aur har custom cake par.
- **Official numbers aur accounts:** Settings mein aik dafa. Website par Contact, app mein FAQs & Support. Wahin likha hai: "We never ask for your OTP or PIN."

Wapsi, rozana hisaab aur gateway: `PAYMENTS.md`.

## Do-qadmi login lagana (sirf malik)

Firebase ka qaida (27 Dec 2026, firebase.google.com/docs/auth/web/totp-mfa): console mein iska button nahi, aur project "Identity Platform" par upgrade hona chahiye. Muft (Spark) plan par bhi ho jata hai, card nahi mangta: rozana 3,000 users ki had. Upgrade wapas nahi hota.

1. Firebase Console > project chunein > Authentication > Settings > **Blocking functions** (ya User activity logging) > **Upgrade**. Google Cloud Console wala "Enable" button billing mangta hai, us se na karein. Cloud Shell pehli dafa **Authorize** poochhe to malik khud dabaye.
2. Google Cloud Console (console.cloud.google.com) mein wohi project chunein, upar **Cloud Shell** (`>_`) kholein aur yeh chalayein. `PROJECT` ki jagah pehle `alizay-baking-staging`:

```
curl -X PATCH "https://identitytoolkit.googleapis.com/admin/v2/projects/PROJECT/config?updateMask=mfa" -H "Authorization: Bearer $(gcloud auth print-access-token)" -H "Content-Type: application/json" -H "X-Goog-User-Project: PROJECT" -d '{"mfa":{"providerConfigs":[{"state":"ENABLED","totpProviderConfig":{"adjacentIntervals":1}}]}}'
```

3. Admin panel > Settings > Security > email confirm karein > **Set Up Two-Step Login** > phone ki Authenticator app se QR ki jagah key likhein.
4. Dobara login karein. Ab **Require two-step login for Owner and Staff** on karein. Pehle on nahi hota, taake koi bahar band na ho jaye.
5. **Do Owner accounts rakhein.** Phone kho jaye to doosra Owner Users > **Reset 2-Step** dabata hai. Aik hi Owner ho to raasta sirf Firebase Console hai: Firestore > `security` > `config` > `twoStep` = `false`.

## App Check: pehle dekhna, phir rokna

App Check batata hai ke request asli app ya website se aayi, kisi robot se nahi.

1. Website: `WEBSITE.md` qadam 2 (reCAPTCHA Enterprise, 10,000 mahana muft).
2. Firebase > App Check > **APIs** > do hafte sirf "verified" percent dekhein. **Abhi Enforce na dabayein.**
3. App: Android ko Play Integrity, iPhone ko App Attest chahiye, aur dono native hain. App ka mojooda Firebase library yeh khud nahi karti. Store IDs milne ke baad (Stage 9) native hissa lagana hoga.
4. **Admin panel abhi App Check nahi bhejta.** Rokne se pehle us ka code bhi lagana hoga.
5. Jab website, app aur panel teeno verified hon: `functions/.env` mein `REQUIRE_APP_CHECK=true`, functions deploy, phir console mein Firestore ka Enforce.

Pehle Enforce kiya to app aur admin panel dono band ho jayenge.

## Console ki settings (sirf malik)

| Kaam | Kahan | Kyun |
|---|---|---|
| SMS sirf Pakistan | Authentication > Settings > SMS region policy | OTP bill fraud. Google ki apni had: aik number par 4 ghante mein 5 SMS |
| Password policy, kam az kam 10 harf | Authentication > Settings | Kamzor password |
| Email enumeration protection on | Authentication > Settings | Ajnabi ko na pata chale kis ka account hai |
| API key restrict | Google Cloud > Credentials | Sirf zaroori Firebase APIs. Gemini kabhi na jorein. Referrer/app ki rok pehle staging par azmayein |
| Budget alert $5, $10, $20 | Google Cloud > Billing > Budgets | **Alert sirf batata hai, kharcha rokta nahi** |
| TTL: `muted`, `writeCounts`, `orderLimits`, `trackingLimits`, field `expireAt` | Firestore > Time-to-live | Purani ginti khud mit jaye |
| Apne Google account par 2-step | myaccount.google.com | Yeh account sab kuch khol sakta hai |

## Custom claims

Role `users/{uid}` mein hi rakha. Claims login token mein aik ghante tak purane reh sakte hain; abhi role hatate hi access foran khatam hota hai. Is liye badalne ka faida nahi.

## Abhi baqi, sach sach

- **#2 live par tab band hoga jab malik do-qadmi login on kare.** 27 Dec 2026 ko staging par online azmaya gaya (script se): sirf password se koi andar nahi gaya, ghalat code ruka, sahi code chala, aur sirf password wale staff ko orders aur customers nahi dikhe. Asli phone app aur panel ki apni screens se abhi nahi azmaya.
- Limits, alerts aur payment **functions deploy hone ke baad** hi kaam karte hain (Blaze plan).
- Chat ki rok likhne ke **baad** lagti hai: kuch zyada messages aa sakte hain. Chor bohat se accounts bana le to App Check hi rokega.
- Naye device ki khabar panel khud bhejta hai. Apna program likhne wala chor is se bach sakta hai; asal rok do-qadmi login hai.
- App aur website ke password wale customers ka number SMS se confirm nahi hota. Un ka pehla order "Call before baking" dikhata hai. Website ke guest SMS code nahi dete: order "Awaiting confirmation" rehta hai jab tak bakery call ya WhatsApp na kare. Hadein: aik number 3 order roz, aik internet address 10 order ghante mein, sab guests 60 order ghante mein, aur aik chhupa khana jo sirf robot bharte hain (`functions/orders.js`).
- App ka login token phone par aam storage mein hai (Firebase JS ka apna tareeqa), encrypted nahi.
- 3 moderate khatre app ke **build tools** mein hain (`@expo/fingerprint`). Phone mein nahi jate. Hal Expo ka purana version mangta hai, is liye chhora.
- Firebase phone login (reCAPTCHA) CSP ke saath asli Google par nahi chala: emulator robot check nahi karta. Staging par pehle azmayein.
- Bahar ke security expert ne nahi dekha.
