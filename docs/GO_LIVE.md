# Is kaam ko live karne ki tarteeb

Har qadam ke baad ruk kar check karein. **Qadam 1 se pehle aage na barhein**, warna admin panel khul nahi sakega.

1. **Owner role.** Firebase Console > Authentication mein apne admin email ki **User UID** copy karein. Firestore > `users` > usi UID ka document kholein (na ho to banayein) aur field dalein: `role` (string) = `owner`.
2. **Rules sab se pehle.** 26 Dec 2026 ko live rules sab ke liye khule thay (`allow read, write: if true`). `firestore.rules` ka text Firebase Console > Firestore > Rules mein paste kar ke Publish karein. Purani app aur purana admin panel in ke saath chalne chahiye; sirf purani app ka card wala (nakli) payment aur kuch reviews ruk jayenge.
3. **GitHub par backup.** Branch push karein. GitHub par "Checks" hari (green) hone ka intezar karein.
4. **Database backup** lagayein: `BACKUP.md`.
5. **Merge aur rules saath saath.** Stage 2 ka admin panel aur Stage 2 ke rules aik doosre ke baghair nahi chalte: purana panel naye rules mein order ka status nahi badal sakta. Is liye thore rush wale waqt mein merge karein, Vercel khatam hote hi rules publish karein, page refresh karein, aur aik order ka status badal kar check karein.
   Stage 5 mein bhi yehi hai: role badalna aur payment naye panel, naye rules aur naye functions ke saath hi chalte hain. Teeno aik hi waqt mein live karein, pehle staging par. Security ki settings: `SECURITY.md`.
   Stage 6 mein **index** bhi chahiye, warna Payments page nahi khulega: `PAYMENTS.md`.
   Stage 7: ilaqay aur time slots Settings mein **sab se aakhir** mein bharein, jab naya app customers ke paas ho: `PAKISTAN.md`.
6. **Functions deploy.** Is ke liye Firebase ka **Blaze plan** chahiye (paisay lag sakte hain: `ORDERS.md` dekhein). Is ke baghair "Add Order" aur naya app order nahi bana sakte. Pehli dafa se pehle `functions/` ki jagah (region) check karein: `ORDERS.md`. Firebase `onOrderStatusChanged` delete karne ko poochhe to haan karein: ab notification doosri function bhejti hai.
7. **Naya app** functions ke BAAD hi customers ko dein, warna order aur account delete nahi chalenge. Build aur phone par check: `MOBILE_APP.md`.
8. **Purani app check karein:** aik order, aik chat message aur aik custom request. Masla ho to Firestore > Rules > history se purane rules aik click mein wapas aa jate hain.
9. **Website** sab se aakhir mein: `WEBSITE.md`.

Rules deploy karne ka command:

```
npm run firebase -- deploy --only firestore:rules --project production
```
