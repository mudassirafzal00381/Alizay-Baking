# Teen alag databases

| Naam | Kis liye | Asal customers ka data? |
|---|---|---|
| `local` | Aap ke computer par test. Band karte hi sab bhool jata hai | Nahi |
| `staging` | Internet par test project, doosron ko dikhane ke liye. | Nahi |
| `production` | Asal bakery (`alizay-baking`) | **Haan** |

Jis screen par neeche ya upar "Test database" likha ho, wo asal bakery nahi hai.

## Roz ka istemal

Pehli dafa (Java 25 bhi chahiye):

```
npm install
npm run tools:install
```

Phir do alag terminals mein:

```
npm run db
```
```
npm run dev
```

Pehla terminal test email aur password dikhata hai. Phone app ke liye doosre terminal mein `customer-app` ke andar `npm start` chalayein. Phone aur computer aik hi Wi-Fi par hon, aur Windows Firewall poochhe to private network ki ijazat dein.

## Kaun sa command kya kholta hai

| Command | Database |
|---|---|
| `npm run dev` (admin) aur `npm start` (app) | local |
| `npm run build` aur Vercel ki asal website | production |
| Vercel ke preview pages | staging (is ke baghair preview ruk jata hai, asal bakery nahi kholta) |
| EAS `development` aur `preview` build | staging |
| EAS `production` build (Play Store / App Store) | production |

Asal data jaan boojh kar dekhna ho to customer app mein `npm run live`. Admin panel mein PowerShell se:

```
$env:DATABASE = "production"; npm run dev
```

Us window ko kaam ke baad band kar dein.

## Staging project

`alizay-baking-staging`, 27 Dec 2026 ko bana. Firestore Mumbai (`asia-south1`), production mode, Email/Password login on. Config dono `environments.js` mein hai aur chhupi hui cheez nahi. **Service account ki JSON file ya password kabhi code ya chat mein na dalein.** Asal customers ka data yahan kabhi copy na karein.

Stage 5 ke rules yahan 27 Dec 2026 ko publish hue (asal bakery par abhi Stage 1 wale hain). `firestore.rules` badle to yahan bhi dobara publish karein.

Dukan ki settings aur 3 test accounts (Owner, Staff, Customer): `npm run staging:fill`. Asli menu (products aur categories) ki copy: `npm run staging:menu`. Yeh asli database ko sirf parhta hai; asli menu badle to dobara chalayein. Naam, units aur doosron ki tasveerein theek karna (backup aur wapsi ke saath): `npm run catalog -- plan staging`, tafseel `PROGRESS.md` mein. Emails aur passwords `staging-accounts.local` mein hain, jo git mein nahi jati. **Yeh file kisi ko na bhejein.**

Admin panel staging par: `$env:DATABASE = "staging"; npm run dev`. Website: `$env:DATABASE = "staging"; npm --prefix website run dev`. App: `customer-app` mein `$env:EXPO_PUBLIC_DATABASE = "staging"; npx expo start`.

## Purani seed scripts

`customer-app/seed_*.js` asal menu ko delete kar ke dobara likhti thin, aur `seed_reviews.js` banawati reviews daalti thi. Ab ye pehli line par ruk jati hain.
