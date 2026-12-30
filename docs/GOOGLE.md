# Google par aana (Muzaffargarh)

Google ke qaide 30 December 2026 ko un ke apne pages par dekhe gaye (links neeche). **Koi bhi "number 1" ki guarantee nahi de sakta**, aur Google paise le kar map mein upar nahi karta. Jo aisa kahe us ko paise na dein.

## Website mein kya ho chuka hai

- Google ke liye band wala taala hataya: `netlify.toml` > `SHOW_IN_GOOGLE`. Sirf asli website, previews nahi.
- Har page ka apna title, jis mein woh lafz hain jo log likhte hain:

| Log yeh likhte hain | Yeh page |
| --- | --- |
| bakery in Muzaffargarh, cake delivery Muzaffargarh | pehla page |
| cake price in Muzaffargarh | `/menu` aur har cake ka page |
| birthday cake Muzaffargarh | `/occasion/birthday` |
| wedding cake, anniversary cake, baby shower cake, Eid cake | `/occasion/...` |
| custom cake Muzaffargarh | `/custom-cake` |
| cake shop Muzaffargarh | `/contact` |

Yeh lafz samajh se chune gaye hain. Kitne log likhte hain, yeh Search Console 2 ya 3 mahine baad khud batayega.

## Aap ke 3 kaam (sab muft)

### 1. Google Business Profile: sab se zaroori

"bakery near me" par upar jo **map** aata hai woh website se nahi, is se aata hai.

1. [business.google.com](https://business.google.com) > apni bakery ka naam: `Alizay Baking`. Naam mein "best cake Muzaffargarh" jaise lafz **na** jorein, sirf asli naam.
2. Category: **Bakery**. Doosri: **Cake shop**.
3. Phone `0306 1919029`, website ka link, waqt: bilkul wahi jo website par hain.
4. Customers aap ke pate par cake lene aate hain to pata dikhayein. Nahi aate to pata chhupayein aur ilaqa **Muzaffargarh** likhein.
5. Google verify karega (phone, video ya khat). Code kisi ko na dein.
6. Apne banaye hue cakes ki 10 ya zyada photos. Har hafte 1 ya 2 nayi.
7. Har asli customer se review ki guzarish karein, aur har review ka jawab dein. Badle mein discount ya tohfa **nahi**, aur khud ya dost se jhoota review nahi: Google profile band kar sakta hai.

### 2. Search Console: Google ko website batana

Naya version online hone ke **baad**.

1. [Search Console](https://search.google.com/search-console) > Add property > **URL prefix** > `https://alizay-baking.netlify.app/`
2. **HTML tag** chunein. `content="..."` ke andar wala code mujhe bhejein. Yeh password nahi, har website par khula hota hai. Main use `GOOGLE_VERIFICATION` mein lagata hoon, naya version jata hai, phir aap **Verify** dabayein. Code baad mein bhi website mein rehna chahiye.
3. **Sitemaps** > `sitemap.xml` > Submit.
4. Upar search box mein pehla page, `/menu`, `/occasion/birthday`, `/occasion/wedding` ka link dalein > **Request indexing**. Bar bar dabane se jaldi nahi hota.

Google ke mutabiq kuch **din se kuch hafte** lagte hain, aur har page ka aana pakka nahi.

### 3. Social pages mein website ka link

Facebook, Instagram aur TikTok ki profile mein website ka link lagayein. Teeno par naam, phone aur shehar aik jaisa: `Alizay Baking, Muzaffargarh`.

## Domain

`.netlify.app` chal jata hai, lekin apna domain behtar hai: log us par bharosa karte hain, aur jo mehnat Google mein hoti hai woh aap ke naam par jama hoti hai. Jitni jaldi lein utna acha. Qadam: `DOMAIN.md`. Purane links khud naye par jate hain.

## Kaise dekhein

- Google mein likhein: `site:alizay-baking.netlify.app`. Pages nazar aayen to Google ne website le li hai.
- Search Console > **Performance**: kin lafzon par website dikhi.

## Raftar

- Dekhne wale pages 10 minute purana menu dikha sakte hain, taake customer database ka intezar na kare. Cart, checkout aur custom cake mein qeemat hamesha 1 minute ke andar ki hoti hai, aur aakhri qeemat server deta hai.
- Netlify ka free server Amreeka mein hai. Singapore ka server sirf paid plan par hai (docs.netlify.com, 30 December 2026). Is liye Pakistan mein pehla jawab lag bhag 1 second leta hai.

## Google phir se band karna

`netlify.toml` mein `SHOW_IN_GOOGLE = "yes"` wali line hata kar push karein.

Zaraye: [map ki ranking](https://support.google.com/business/answer/7091), [verify karna](https://support.google.com/webmasters/answer/9008080), [indexing ki guzarish](https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl), [pata aur ilaqa](https://support.google.com/business/answer/3038177).
