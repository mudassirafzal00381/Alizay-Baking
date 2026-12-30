# 🎂 Alizay Baking — Bakery Ordering System

A complete ordering system for **Alizay Baking**, a home bakery and shop: customers browse products and place standard or custom cake orders, while the owner manages products, inventory and orders from an admin panel — all on one Firebase project.

## ✨ Features

- 📱 **Customer app** — browse products, order standard or custom cakes with image upload, track order status in real time
- 🛠️ **Admin panel** — product, inventory and order management
- 🌐 Website storefront included in the same codebase
- 🔐 Server-side pricing and security: price, discount, delivery fee, stock and roles are decided by the server, never trusted from the browser
- 🧪 Automated tests, including Firestore security-rules tests on the Firebase emulator

## 🧰 Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React + Vite |
| Backend | Firebase (Firestore, Auth, Cloud Functions, Storage) |
| Testing | Vitest + Firebase Emulator Suite |
| Hosting | Vercel / Netlify configs included |

## 🚀 Run Locally

```bash
npm install
npm run dev     # development server
npm test        # unit tests
npm run build   # production build
```

Project structure: `customer-app/` (customer experience), `src/` + `store/` (admin/storefront), `functions/` (Cloud Functions), `firestore.rules` (security rules), `docs/` (project documentation).


---

Built by **[Muhammad Mudassir](https://github.com/mudassirafzal00381)** — Full Stack Developer · [Portfolio](https://mudassirafzal00381.github.io/muhammadmudassir/) · [LinkedIn](https://www.linkedin.com/in/muhammad-mudassir-336b9b410/)
