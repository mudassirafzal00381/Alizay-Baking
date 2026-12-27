# Play Store aur App Store (Stage 9)

Rules 27 December 2026 ko official pages par dekhe gaye. Submit karne ke din dobara dekhein, yeh badalte hain. **Submit ka button aap khud dabayein.**

- Store ka matan: `store/listing.json` (English, copy karein)
- Icon aur chaurhi tasveer: `store/graphics/`
- Final file ki jaanch: `npm run check:build raasta/app.aab` (ya `.ipa`)

## Tarteeb

1. **Pehle online nizam tayyar ho.** Naye functions, rules, website (privacy aur account delete ke page) live hon. Is ke baghair app reviewer ke haath mein kaam nahi karegi. Yeh Stage 10 ki live tarteeb hai.
2. **Nakli reviews hatayein.** Database mein 4 sample reviews hain. Admin panel > Reviews mein un par Reject dabayein. Nakli review dono stores par mana hai.
3. **Google Play account** banayein: aik baar $25, sarkari ID lagti hai. **Apple Developer** $99 saalana. Shakhsi account par Apple Store mein **aap ka asal naam** bechne wale ke taur par dikhega. Bakery ka naam dikhana ho to registered company aur D-U-N-S number chahiye.
4. **Test build** (`docs/MOBILE_APP.md`) aur `docs/Phone_Checklist.pdf` asli phones par.
5. **Final build:** `eas build --platform android --profile production`. File utaar kar `npm run check:build` chalayein. Har line `OK` honi chahiye.
6. Play Console: app banayein, neeche wale forms bharein, file **Closed testing** mein daalein.
7. **12 asli tester, lagataar 14 din.** Koi nikal kar wapas aaye to us ki ginti dobara shuru hoti hai, is liye 15 se 20 log rakhein. Paise wale nakli tester na lein.
8. "Apply for production". Jawab lag bhag 7 din mein aata hai.
9. iPhone: `eas build --platform ios --profile production`, TestFlight, phir App Store Connect.

`eas submit` Android par sirf internal test ka **draft** banata hai, khud customers tak nahi jaata.

### Thore logon se shuru karna

- **Google:** pehli release par yeh option hai hi nahi, sirf updates par. Is liye closed test hi pehla chhota qadam hai. Updates par: 10%, 2 din, phir 50%, phir 100%. Crash barhein to **Manage rollout > Halt rollout**.
- **Apple:** updates 7 din mein: 1, 2, 5, 10, 20, 50, 100%. Pehli release par nahi.
- Crash: admin panel > Settings > Mobile App > Problems in the App, aur Play Console > Android vitals. Zarurat par wahin se Maintenance on karein.

## Google Play ke jawab

| Sawal | Jawab |
|---|---|
| Category | Food & Drink |
| Free ya paid | Free |
| Mulk | Pakistan |
| Privacy policy | `https://aap-ka-domain/privacy` |
| Account delete ka link | `https://aap-ka-domain/delete-account` |
| Ads | No |
| Target age | **18 and over** (order aik khareedari hai; bachon wale sakht rules nahi lagte). "Restrict minor access" alag option hai, zaroori nahi |
| Content rating | Tashadud, gaali, jua, nasha: No. Log aapas mein baat karte hain: No, sirf bakery se. Doosron ka likha nazar aata hai: Yes, reviews jo pehle parhe jate hain. Location share: No. Digital cheezein bikti hain: No |
| Payment | Asal cheezein (cake). Google ka payment system zaroori nahi |
| App access | "Some parts need a login", neeche reviewer ka account |
| Government, health, financial | No. (Yeh sawal Console mein aayein to; official page par inki list confirm nahi hui) |

### Data safety

Sab data internet par encrypted jata hai: **Yes**. User delete karwa sakta hai: **Yes**. Kisi ke sath **share: No** (Google Firebase aur Expo hamari taraf se kaam karte hain, Google unhein "service provider" kehta hai).

| Google ka naam | Kya | Zaroori? | Kis liye |
|---|---|---|---|
| Name, Email, Phone number | Account aur order | Sirf account banane par | App functionality, Account management |
| Address | Delivery, landmark, map link | Optional (pickup bhi hai) | App functionality |
| User IDs | Account ka number | Sirf account banane par | App functionality, Account management, Fraud prevention |
| Purchase history | Orders | Order par | App functionality |
| Other in-app messages | Bakery se chat | Optional | App functionality |
| Photos | Cake ka design | Optional | App functionality |
| Other user-generated content | Reviews | Optional | App functionality |
| App interactions | Rozana ginti, baghair naam | Zaroori | Analytics |
| Crash logs, Diagnostics | Kharabi, baghair naam | Zaroori | Analytics, App functionality |
| Device or other IDs | Notification ka pata (push token) | Optional | App functionality, Developer communications |

**Nahi lete:** location (GPS), contacts, card number, calendar, audio, doosri apps ki list. Bhejne se pehle: Firebase khud phone ka model, Android version aur IP address bhi leta hai, security ke liye (firebase.google.com/docs/android/play-data-disclosure).

### 14 din ke baad ke sawal (sach likhein; yeh sirf khaka hai)

Google in baaton ka jawab maangta hai. Test ke dauran likhte jayein:

1. Tester kaise mile, aasan tha ya mushkil?
2. Kya unhon ne app ki sab cheezein istemal kein: menu, order, custom cake, chat, tracking?
3. Unhon ne kya kaha, aur raye kaise li (WhatsApp group, checklist)?
4. App kis ke liye hai, aur kya faida deti hai?
5. Pehle saal kitne install ka andaza hai?
6. Test ke baad kya badla?
7. Kaise pata chala ke app tayyar hai?

## Apple ke jawab

| Sawal | Jawab |
|---|---|
| Name, Subtitle, Keywords, Description | `store/listing.json` |
| Category | Food & Drink |
| Data used to track you | **No** |
| Data linked to you | Name, Email, Phone, Physical Address, User ID, Device ID (push token), Purchase History, Photos, Customer Support (chat), Other User Content (reviews) |
| Data not linked to you | Product Interaction, Crash Data, Other Diagnostic Data |
| Age rating | User-Generated Content: Yes (reviews, pehle parhe jate hain). Messaging and Chat: sirf bakery ke sath; sawal ke apne alfaaz parh kar jawab dein. Ads, web browsing, jua, tashadud: No |
| Encryption | Sirf aam HTTPS; app mein pehle se "no" likha hai |
| In-app purchase | Nahi. Cake asal cheez hai (guideline 3.1.3(e)) |
| Sign in with Apple | Zaroori nahi, kyun ke Google ya Facebook login nahi hai. Kabhi lagayein to guideline 4.8 dekhein |

**iPhone ki tasveerein:** 1206x2622 ya 1179x2556 (1 se 10). iPad ki nahi, kyun ke app sirf iPhone ke liye hai. Subtitle ki had App Store Connect mein dekh lein (hum ne 30 se kam rakha).

## Tasveerein (screenshots)

Asli phone par, asal app se, 5 tasveerein. Computer se bani hui nahi, warna sach nahi hongi.

1. Home  2. Aik cake ka page  3. Cart ya checkout, delivery charges ke sath  4. Custom cake  5. Order tracking

- Asal menu ho, "Test database" ki patti na ho. Naam aur address farzi likhein, kisi customer ka nahi.
- **Cake ki tasveerein aap ki apni bakery ki hon.** App ke andar 4 tasveerein (chocolate, cupcake, donut, shaadi ka cake) shuru se rakhi hain. Agar yeh aap ke banaye hue cake nahi, to admin panel se har product par apni tasveer lagayein, warna customer ko dhoka lagega.
- Google: 2 se 8, kam se kam 1080 chaurhi, aur lambai chaurhai ke 2.3 guna se zyada nahi.
- "Best", "No. 1", "Sale", "Download now" ya phone ka frame na lagayein.

## Reviewer ka account

Aap khud app mein aik naya customer account banayein (naam: Store Review). Password sirf Play Console aur App Store Connect mein likhein, chat ya git mein nahi. Customer login mein SMS code nahi lagta, is liye reviewer nahi atkega. Account block ya delete na karein.

Reviewer note (English, copy karein):

```
Alizay Baking is a real bakery in Pakistan. The app sells physical cakes, so payment is in cash on delivery and no in-app purchase is used.

You can see the menu and prices without a login. The login below is needed for ordering, chat and favourites.
- To place a test order: add any cake, choose "Pickup", any day from tomorrow, and "Cash on Delivery". Please write TEST in the note. We will not bake it.
- Delete an account: Account > Delete My Account. Please make a new account to try this.
- Report a review: "Report" under any review on Home or on a product. It hides all reviews of that person on the phone and tells the bakery. Every review is read by staff before it appears.
- Camera and photos are used only when you add a picture of a cake design. The app works without them.
- Notifications are optional.
```

Review ke dinon mein "Store Review" ya "TEST" wala order aaye to Cancel karein, pakayein nahi.

## Sakht reviewer ban kar jaanch

| Rule | Nateeja |
|---|---|
| Nakli rating (dono stores) | **Theek kiya.** Cake par "4.9 (124 reviews)" sample data tha. Ab sitare sirf asal reviews se |
| Nakli reviews | **Aap ka kaam:** 4 sample reviews Reject karein |
| Reviews report aur block karna (Apple 1.2, Google UGC) | **Banaya.** Report se us shakhs ke reviews phone par chhup jate hain, admin panel mein 🚩 aata hai |
| Kya likhna mana hai, Terms mein | **Likha**, aur sign up par Terms aur Privacy ke link |
| Nakli products | **Hataye.** Favourites aur Recent internet na hone par sample cakes dikhate thay |
| Login ke baghair dekhna, account delete app ke andar | Pehle se theek |
| Sirf zaroori permissions, saaf wajah | Pehle se theek; final file par bhi jaanch hogi |
| Android 16 (API 36) | Package mein 36 hai. **Final file par dekhna baqi** |
| 16 KB pages (updates par 1 Feb 2027 se lazmi) | **Final file par dekhna baqi** |
| R8, agar code 10 MB se bara ho (15 Feb 2027 se) | **Final file par dekhna baqi** |
| iOS 26 SDK, iOS 13+ | Expo 58 iOS 16.4+ aur naya Xcode leta hai. **Final file par dekhna baqi** |
| Apple privacy manifest | **Wajahein likhi gayin**, packages se mila kar test |
| Demo account aur chalta hua server | **Aap ka kaam** |
| Android developer verification | Play Console mein app ka naam register karna (30 September 2026 se). Naye app par Console kya poochta hai, wahan dekhein |

Reject ho jaye to ghabrayein nahi: message yahan layein, sach jawab dein, theek kar ke dobara bhejein.

## Sources (27 December 2026)

Google: target API [11926878](https://support.google.com/googleplay/android-developer/answer/11926878), 12 testers [14151465](https://support.google.com/googleplay/android-developer/answer/14151465), account delete [13327111](https://support.google.com/googleplay/android-developer/answer/13327111), data safety [10787469](https://support.google.com/googleplay/android-developer/answer/10787469), tasveerein [9866151](https://support.google.com/googleplay/android-developer/answer/9866151), matan [9898842](https://support.google.com/googleplay/android-developer/answer/9898842), payments [9858738](https://support.google.com/googleplay/android-developer/answer/9858738), reviews [9876937](https://support.google.com/googleplay/android-developer/answer/9876937), rollout [6346149](https://support.google.com/googleplay/android-developer/answer/6346149), umar [9867159](https://support.google.com/googleplay/android-developer/answer/9867159), account [6112435](https://support.google.com/googleplay/android-developer/answer/6112435), aane wali tareekhein [12921780](https://support.google.com/googleplay/android-developer/table/12921780), [16 KB pages](https://developer.android.com/guide/practices/page-sizes).

Apple: [aane wali sharten](https://developer.apple.com/news/upcoming-requirements/), [review guidelines](https://developer.apple.com/app-store/review/guidelines/), [account delete](https://developer.apple.com/support/offering-account-deletion-in-your-app), [privacy](https://developer.apple.com/app-store/app-privacy-details/), [enrollment](https://developer.apple.com/support/enrollment/). Expo: [versions](https://docs.expo.dev/versions/latest/).

Guidelines ke hissay 3, 4 aur 5 sirf khulase se parhe gaye, aur Apple ke encryption aur privacy manifest wale pages nahi khule. Submit se pehle yeh khud dekhein.
