# Hack ya data leak ho jaye to

Is page ko print kar ke rakhein. **Kuch delete na karein**: saboot bhi mit jayega.

## Pehle 10 minute

| Kya hua | Kya karein |
|---|---|
| Staff ka account chori | Admin panel > Users > **Block**. Us ke tamam login foran khatam |
| Owner ka account chori | Doosre Owner se Block karwayein. Na ho to Firebase Console > Authentication > account > **Disable** |
| Ajnabi Owner ban gaya | Users > Block. Settings > Security > "Access and Logins" ki photo le lein |
| Google account chori | g.co/recover. Phir Firebase > Users and permissions mein ajnabi log hatayein |
| Bohat se fake orders | Firebase > Functions logs ki photo. App rokni ho: Firestore > `settings` > `app` > `maintenance` = `true` |
| Kharcha achanak barha | Google Cloud > Billing > Budgets & alerts dekhein. Bohat zyada ho to Billing se project alag karein: **orders ruk jayenge** |
| Koi hamare naam par paise maang raha | Instagram, WhatsApp aur website par likhein: hum account sirf apne WhatsApp number (Contact page par) ya app ki chat se dete hain, OTP ya PIN kabhi nahi mangte. Bank ko foran phone |
| Data mit gaya ya kharab | `BACKUP.md` > "Data kharab ho jaye to" |

## Pehla ghanta

1. Waqt, kya dekha, kis ne dekha: kaghaz par likhein.
2. Google aur admin panel ke password badlein. Users > **Reset 2-Step** us ke liye jis ka phone gaya.
3. Orders > History aur Payments dekhein: kis ne kya badla. Confirm hui raqam bank se milayein.
4. Firestore > Rules > History: rules kisi ne badle? Purane wapas layein.
5. Vercel, GitHub aur Expo ke login aur members dekhein. Ajnabi token mitayein.
6. Claude ko batayein: "INCIDENT.md ke mutabiq jaiza lo". Password ya key chat mein na likhein.

## 24 ghante mein

- **Kis ka data?** Naam, phone, address, orders, chat. Card number hum rakhte hi nahi.
- Jin customers ka data gaya unhein seedha batayein: kya hua, kya gaya, kya karein. Namoona:

> Assalam o Alaikum. [tareekh] ko kisi ne hamare system mein ghair qanooni dakhla kiya. Aap ka naam, phone aur address dekha gaya ho sakta hai. Password aur card number nahi. Hum ne raasta band kar diya hai. Koi hamare naam par OTP, PIN ya paise maange to na dein. Sawal: [official number]

- Cybercrime ki shikayat: https://complaint.fia.gov.pk, helpline **1991** (Peer se Juma, 8 se 4), helpdesk.cyber@fia.gov.pk. Yeh fia.gov.pk/ccw par 27 Dec 2026 ko likha tha. Naya idara NCCIA (nccia.gov.pk) ho sakta hai: us ki website khul nahi saki, is liye pehle 1991 se poochein.
- Data qanoon badal rahe hain: khabar dene ki muddat apne wakeel se poochein.

## Baad mein

Wajah likhein, hal ka test banayein, aur is page mein jo kam tha woh jorein. Har 6 mahine aik mashq.

| Zaroori cheez | Kahan |
|---|---|
| Doosra Owner (naam, phone) | |
| Bank helpline | |
| Developer | |
