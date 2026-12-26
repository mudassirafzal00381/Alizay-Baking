# Tasveerein: tajweez (abhi kuch badla nahi)

Abhi har tasveer text ban kar Firestore ke andar save hoti hai. Aik document 1 MB se bara nahi ho sakta, aur menu kholne par har tasveer dobara download hoti hai. Is se app slow hoti hai aur kharcha barhta hai.

**Tajweez:** tasveerein Firebase Storage mein rakhein aur Firestore mein sirf link. Storage ke liye Blaze plan lazmi hai (https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024, 26 December 2026 ko dekha).

## Safe tarteeb

1. Staging project mein Storage on karein aur rules lagayein: menu ki tasveer sab dekh sakein, sirf Owner badle; custom cake ki tasveer sirf wo customer aur bakery dekhe; sirf JPEG/PNG/WebP, 2 MB tak.
2. Nayi tasveerein Storage mein jayein, chhota size bhi bane (list ke liye 400 px, poori 1200 px). App purani aur nayi dono qisam dikha sake.
3. App ka ye version customers tak pohanchne dein.
4. Backup lein, phir purani tasveerein aik script se move karein: pehle ginti karke dikhaye, phir staging par chale, phir live par. Har document mein purani tasveer 30 din tak rahe.
5. 30 din baad purani tasveerein hatayein.

**Kab:** Stage 3 (website) se pehle, kyunke website ki speed isi par depend karti hai.

**Pehle check karein:** Firebase Console > Storage > Rules. Agar wahan `allow read, write: if true` ya koi tareekh likhi ho to Claude ko batayein; koi bhi files daal sakta hai aur bill aap ka aayega.
