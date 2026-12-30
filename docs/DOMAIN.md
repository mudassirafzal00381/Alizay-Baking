# Apna domain lagana, aur wapas jana

Yeh qadam aap khud karte hain, kyun ke domain aap ke naam par hoga. Password, card ya code kabhi chat mein na bhejein. Netlify, Google aur Firebase ke apne pages 30 December 2026 ko dekhe gaye; in ke buttons ke naam badal sakte hain.

Neeche `aapkidukaan.com` ki jagah apna domain likhein.

## Domain kharidne se pehle

- `.com` ya `.pk`, chota, bina hyphen ke. Phone par bol kar bataya ja sake.
- Registrar mein yeh hona zaroori hai: **DNS records khud badalne ki jagah**. Agle saal (renewal) ki qeemat bhi parhein, sirf pehle saal ki nahi.
- Domain apne naam aur apni email par lein, kisi developer ke naam par nahi. **Two-step login** aur **auto-renew** on karein.

## Qadam 1: Netlify ko domain batayein

1. Netlify > project `alizay-baking` > **Domain management** > **Add a domain** > `www.aapkidukaan.com`.
2. `www.aapkidukaan.com` ko **primary domain** banayein. `aapkidukaan.com` (bina www) khud www par chala jayega.

## Qadam 2: DNS records (jahan se domain kharida)

| Type | Name | Value |
| --- | --- | --- |
| CNAME | `www` | `alizay-baking.netlify.app` (wahi likhein jo Netlify "Pending DNS verification" mein dikhaye) |
| ALIAS, ANAME ya flattened CNAME | `@` | `apex-loadbalancer.netlify.com` |
| Agar upar wala type nahi milta: A | `@` | `75.2.60.5` |

`@` par pehle se koi "parking" A record ho to woh hata dein. **Email ke MX records ko haath na lagayein.** DNS ko kuch ghante lag sakte hain.

## Qadam 3: HTTPS (tala)

Netlify khud muft certificate (Let's Encrypt) leta hai aur khud naya karta hai. **Domain management > HTTPS** mein dekhein. Jab tak tala na aaye, link kisi ko na bhejein.

## Qadam 4: Website ko naya pata batayein

**Deploys > Trigger deploy > Deploy project.** Yeh zaroori hai: website apna pata sirf bante waqt seekhti hai. Is ke baad khud badal jate hain:

- canonical address, `sitemap.xml`, `robots.txt`, WhatsApp/Facebook ka preview, Google ki maloomat;
- purana `alizay-baking.netlify.app` har page samet naye domain par bhejta hai (301). Test previews wahin rehte hain.

Environment variables mein `SITE_URL` hai to use mitayein ya `https://www.aapkidukaan.com` kar dein, kyun ke woh Netlify ke pate se pehle dekha jata hai.

## Qadam 5: Login aur SMS code (Firebase)

[console.firebase.google.com](https://console.firebase.google.com) > woh project jise website use karti hai (abhi `alizay-baking-staging`, launch par `alizay-baking`):

1. **Authentication > Settings > Authorized domains > Add domain:** `aapkidukaan.com` aur `www.aapkidukaan.com`. Is ke baghair SMS code nahi jata.
2. Wahin **SMS region policy:** sirf Pakistan.
3. App Check on ho to us ki reCAPTCHA key mein bhi yeh domain jorein.
4. Google Cloud mein web API key par website ki had lagi ho to wahan bhi.

## Qadam 6: App aur Google

1. App ke links: agli app build se pehle `EXPO_PUBLIC_SITE_URL=https://www.aapkidukaan.com` (`MOBILE_APP.md`).
2. **Google mein sirf launch ke baad.** Abhi website test menu dikhati hai, is liye Google se jaan boojh kar chhupi hai. Launch par: `GO_LIVE.md`, phir `SHOW_IN_GOOGLE` = `yes`.
3. [Search Console](https://search.google.com/search-console) > Add property > **Domain** > diya gaya TXT record DNS mein `@` par. 2 ya 3 din lag sakte hain. **Yeh record baad mein bhi na mitayein.** Phir **Sitemaps** mein `https://www.aapkidukaan.com/sitemap.xml`.
4. Google Business Profile, Instagram aur Facebook mein naya link.

## Check

1. `http://aapkidukaan.com` kholein: `https://www.aapkidukaan.com` khulna chahiye, taale ke sath.
2. `https://alizay-baking.netlify.app/menu` bhi naye domain ke menu par jana chahiye.
3. `https://www.aapkidukaan.com/sitemap.xml` mein har line naye domain se shuru ho.
4. Login karein, aur "Delete my account" ke page par apne number ka SMS code mangwa kar dekhein (delete na karein).
5. WhatsApp par kisi cake ka link apne aap ko bhejein: tasveer aur naam aana chahiye.

## Kuch kharab ho jaye: wapas jana

**Website ka naya version kharab hai (1 minute):**

1. Netlify > **Deploys** > upar se neeche dekhein: aakhri version jo theek tha (green "Published" wala us din ka).
2. Us par click > **Publish deploy**. Purana version foran wapas aa jata hai.
3. **Lock to stop auto publishing** dabayein, warna agla push phir naya version laga dega. Masla theek hone par unlock.

Is se orders, menu ya customers ka kuch nahi badalta: yeh database mein hain, website ke version mein nahi.

**Code bhi wapas karna ho:** `git revert`, kabhi force push nahi. Phase 8 se pehle ka code: branch `website-phase-7`.

**Naya domain kaam nahi karta:** Netlify > Domain management mein `alizay-baking.netlify.app` ko primary banayein aur dobara deploy karein. Tab yeh pata phir seedha khulta hai.

**Purane links:** `/product/naam--id` waale sab links chalte rehte hain (301). Purane version par wapas jayen to chhote naye links (`/product/naam`) wahan "Page not found" denge. Is liye pehle 1 ya 2 din naye version ko dekhein, phir naye links chhapwayein.
