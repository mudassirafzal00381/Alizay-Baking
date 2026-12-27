# Customer app: build, test aur settings

App ka code `customer-app/` mein hai. Yeh guide malik ke liye hai: accounts, passwords aur keys sirf aap khud dalein, chat mein kabhi na likhein.

## Pakke naam (store par app aane ke baad kabhi nahi badalte)

| Cheez | Value |
| --- | --- |
| Android package aur iOS bundle identifier | `com.alizaybaking.app` |
| Link jo app kholta hai | `alizaybaking://` |

Pasand na ho to **pehli build se pehle** batayein.

Version: customer ko nazar aane wala number `customer-app/app.json` mein `version` hai (jaise 1.0.0). Har naye update par barhayein. Store ka andar wala number Expo khud barhata hai.

Icon aur start picture aap ke logo ko dekh kar banayi gayi **pehli shakal** hain (`logo.png` sirf 225x225 hai, store ko 1024x1024 chahiye). Asal logo ki bari file ho to woh lagani behtar hai. Dobara banana: `node customer-app/assets/source/make-icons.mjs`.

## Pehle kya chahiye

1. **Staging database** (`DATABASES.md`). Test build usi se chalti hai, taake asli orders kharab na hon. Is ke baghair test build khulegi nahi. Us project mein rules aur functions bhi hon, warna login, order aur account delete kaam nahi karenge.
2. **Expo account** (free): [expo.dev](https://expo.dev). Free plan mein 15 Android aur 15 iOS builds likhi hain (expo.dev/pricing, 26 Dec 2026).
3. iPhone build ke liye **paid Apple Developer account**. Expo ki guide fee $99 likhti hai; khareedne se pehle Apple ki site par dekh lein. Android test build ke liye Google Play account abhi nahi chahiye.

## Android test build

PowerShell mein, project ke folder se. Aik aik line:

```powershell
npm install --global eas-cli
```
```powershell
cd customer-app
```
```powershell
eas login
```
```powershell
eas init
```

`eas init` `app.json` mein project ka number likhta hai. Is ke baghair notifications nahi aate. Yeh tabdeeli commit honi chahiye.

```powershell
eas build --platform android --profile preview
```

Pehli dafa poochega ke keystore (dastakhat ki chabi) banaye: **Yes**. Aakhir mein link milta hai; phone par khol kar APK install karein.

## Keystore ka backup: foran

Yeh chabi sabit karti hai ke update aap ka hai.

1. `eas credentials` chalayein, phir **Android**, phir profile.
2. **credentials.json: Upload/Download credentials...**, phir **Download credentials from EAS to credentials.json**.
3. `credentials.json` aur keystore file ki **do copies** rakhein: aik USB par, aik password manager ya mehfooz cloud mein. Phir project folder se hata dein.
4. Kisi ko na bhejein. Git mein nahi jayengi, `.gitignore` rokta hai.

## Notifications

1. Firebase Console > Project settings > Your apps > Add app > **Android**, package `com.alizaybaking.app`.
2. `google-services.json` download kar ke `customer-app/` mein rakhein, aur `app.json` ke `android` mein `"googleServicesFile": "./google-services.json"` likhwayein (Claude kar dega). Yeh file secret nahi.
3. Project settings > Service accounts > **Generate new private key**. **Yeh file secret hai.**
4. [expo.dev](https://expo.dev) > project > Credentials > Android > **FCM V1 service account key** par upload karein, phir computer se mita dein.
5. Nayi build banayein.

Staging aur production alag Firebase projects hain: test build ke liye staging wali files.

## iPhone test build

```powershell
eas device:create
```
```powershell
eas build --platform ios --profile preview
```

Pehla command iPhone register karta hai. Expo Apple ka login poochega; aap khud dalein.

## Website ke link se app kholna

Domain milne ke baad:

1. `customer-app/eas.json` mein har profile ke `env` mein `"EXPO_PUBLIC_SITE_URL": "https://aap-ka-domain"`, phir nayi build. Isi se "Share" mein product ka link bhi aata hai.
2. Vercel mein website ke environment variables:

| Naam | Kahan se |
| --- | --- |
| `ANDROID_CERT_SHA256` | `eas credentials` mein SHA256 Fingerprint. Play Store ke baad Play Console > App signing wala bhi, comma ke saath |
| `APPLE_TEAM_ID` | Apple Developer > Membership |

Jab tak yeh khali hain, link website kholta hai. Kuch kharab nahi hota.

## Admin panel > Settings > Mobile App

- **Maintenance:** app sab ke liye band, aap ke message ke saath. Website chalti rehti hai.
- **Oldest version:** is se purani app "Please update" dikhati hai. Pehle store ka link save karein aur naya version store mein live hone dein.
- **Problems in the App:** phones ki bheji hui kharabiyan, customer ki koi maloomat nahi. Developer ko dikhayein.

Firestore > Time-to-live mein collection `appProblemLimits`, field `expireAt` bhi laga dein.

## Account delete

Customer khud karta hai: app mein Account > Delete My Account, ya website par `/delete-account`. Store ke form mein yahi website link dena hoga. Naam, phone, address, chat, tasveerein, reviews foran delete. Bills baghair naam ke 6 saal rehte hain (Sales Tax Act 1990 s.24, Income Tax Ordinance 2001 s.174). Khula order pehle poora hota hai. Privacy text khud bhi parh lein; qanooni mashwara nahi hai.

**Store ke form (Data safety / App Privacy), Stage 7 se:** app rozana ginti bhejta hai (app khula, product, cart, checkout) baghair naam, account ya phone ki pehchan ke: "App activity / Product interaction", analytics ke liye, user se jura hua nahi. Address ke saath landmark aur map link bhi "Physical address" mein aate hain. App location ki ijazat nahi mangta. Form bharte waqt store ke apne alfaaz dobara parh lein.

Sirf SMS wale guest website par delete karte hain, kyun ke app ka login email aur password se hai.

## Asli phone par checklist

Har line ko **aik chhote aur aik bare Android phone, aur aik iPhone** par karein. Masla ho to screenshot lein.

- [ ] Icon, naam aur start picture theek
- [ ] Baghair login: menu, product, price, cart
- [ ] Checkout par login maanga, login ke baad cart wahi raha
- [ ] Order, admin panel mein 📱 App badge, phir cancel
- [ ] Order ke baad "Shall we tell you?"; "Not now" par app chalti rahe
- [ ] "Yes" ke baad notification: order status, chat, quote. App khuli, peeche aur band, teenon mein. Tap sahi page khole
- [ ] Offers band hon to offer na aaye, order ka message aaye
- [ ] Gallery aur camera se tasveer; camera ko "Deny" kar ke bhi app chale
- [ ] Aeroplane mode: saaf message, internet wapas aane par menu khud aaye
- [ ] Order bhejte waqt internet band: do dafa dabane par bhi aik hi order
- [ ] Phone settings mein sab se bara text: koi button chhupe nahi
- [ ] Android back button: checkout mein aik qadam peeche
- [ ] Keyboard khule to field aur button nazar aayein (checkout, chat, custom cake, product ka cake message, review, Account mein Edit)
- [ ] Cart mein 7-8 alag cakes dalein, app ko zabardasti band karein: cart aur tasveerein wahi rahein
- [ ] Phone ki storage taqreeban bhari ho: login ke baad cart khali na ho
- [ ] Order Again, Share, Saved Address
- [ ] Rating ki window sirf store se install app mein aati hai, aur har dafa nahi
- [ ] Maintenance on/off
- [ ] Naye test account ko delete karein, phir usi se login na ho
