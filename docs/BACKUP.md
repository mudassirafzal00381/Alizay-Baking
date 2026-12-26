# Backup aur wapsi

Google ke docs 26 December 2026 ko dekhe gaye: https://firebase.google.com/docs/firestore/backups

**Abhi live database ka koi automatic backup is project se set nahi hua.** Ye kaam aap ki ijazat aur Firebase ke Blaze plan se hoga (backup ki storage aur restore ke paise lagte hain; rate Google ke pricing page par dekhein).

## Plan

- Roz ka backup, 7 din tak rakha jaye.
- Haftay ka backup (Sunday), 14 hafte tak rakha jaye. Is se zyada Google ijazat nahi deta.
- Har mahine aik dafa wapsi ki mashq.
- Google Cloud mein budget alert.

## Lagane ka aasan tareeqa

Google Cloud Console > Firestore > **Databases** > `(default)` ki line mein **Scheduled backups** > **Edit settings** > Daily aur Weekly chunein > **Save**.

Ya commands se (pehle `npm run tools:install`, phir login):

```
npm run firebase -- login
```
```
npm run firebase -- firestore:backups:schedules:create --project production --database "(default)" --recurrence DAILY --retention 7d
```
```
npm run firebase -- firestore:backups:schedules:create --project production --database "(default)" --recurrence WEEKLY --day-of-week SUNDAY --retention 14w
```

## Data kharab ho jaye to

1. Ghabra kar kuch delete na karein. Naye orders rokne hon to app ka admin band rakhein aur WhatsApp par orders lein.
2. Backups ki list dekhein:

```
npm run firebase -- firestore:backups:list --project production
```

3. Backup hamesha **nayi** database mein wapas aata hai, purani ke upar nahi. Is liye asal data mehfooz rehta hai:

```
npm run firebase -- firestore:databases:restore --project production --database wapsi-1 --backup BACKUP_KA_NAAM
```

4. Nayi database mein orders aur customers check karein.
5. Sirf kharab hone wale documents wapas copy karein. Ye kaam Claude ke sath karein, live tabdeeli se pehle.

## Mashq ka record

| Tareekh | Kahan | Nateeja |
|---|---|---|
| | | |
