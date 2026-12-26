# Is kaam ko live karne ki tarteeb

Har qadam ke baad ruk kar check karein. **Qadam 1 se pehle aage na barhein**, warna admin panel khul nahi sakega.

1. **Owner role.** Firebase Console > Authentication mein apne admin email ki **User UID** copy karein. Firestore > `users` > usi UID ka document kholein (na ho to banayein) aur field dalein: `role` (string) = `owner`.
2. **Rules sab se pehle.** 26 Dec 2026 ko live rules sab ke liye khule thay (`allow read, write: if true`). `firestore.rules` ka text Firebase Console > Firestore > Rules mein paste kar ke Publish karein. Purani app aur purana admin panel in ke saath chalne chahiye; sirf purani app ka card wala (nakli) payment aur kuch reviews ruk jayenge.
3. **GitHub par backup.** Branch push karein. GitHub par "Checks" hari (green) hone ka intezar karein.
4. **Database backup** lagayein: `BACKUP.md`.
5. **Merge** karein. Vercel naya admin panel khud laga deta hai. Login kar ke check karein.
6. **Functions deploy.** `firestore.rules` qadam 2 ke baad badli ho to rules bhi dobara deploy karein. Firebase `onOrderStatusChanged` delete karne ko poochhe to haan karein: ab notification doosri function bhejti hai.
7. **Purani app check karein:** aik order, aik chat message aur aik custom request. Masla ho to Firestore > Rules > history se purane rules aik click mein wapas aa jate hain.

Rules deploy karne ka command:

```
npm run firebase -- deploy --only firestore:rules --project production
```
