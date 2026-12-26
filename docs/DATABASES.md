# Teen alag databases

| Naam | Kis liye | Asal customers ka data? |
|---|---|---|
| `local` | Aap ke computer par test. Band karte hi sab bhool jata hai | Nahi |
| `staging` | Internet par test project, doosron ko dikhane ke liye. **Abhi bana nahi** | Nahi |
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

## Staging banana (sirf aap kar sakte hain)

1. https://console.firebase.google.com par **Create a project**: naam `alizay-baking-staging`.
2. Authentication mein **Email/Password** on karein. Firestore Database banayein (production mode).
3. Project settings mein **Web app** add karein aur `firebaseConfig` copy karein.
4. Claude ko wo config dein. Ye chhupi hui cheez nahi hoti. **Service account ki JSON file ya password kabhi na dein.**

Config in dono files mein `staging: null` ki jagah jata hai: `src/firebase/environments.js` aur `customer-app/src/firebase/environments.js`.

## Purani seed scripts

`customer-app/seed_*.js` asal menu ko delete kar ke dobara likhti thin, aur `seed_reviews.js` banawati reviews daalti thi. Ab ye pehli line par ruk jati hain.
