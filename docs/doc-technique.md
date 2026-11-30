# Documentation technique

## Stack
Next.js 15 (App Router), React 18, Tailwind 4, Prisma 7 + PostgreSQL (Neon en ligne), Keystatic (CMS fichiers), Stripe, nodemailer, Twilio, jose (JWT admin). Tests : Vitest, Playwright. Gestionnaire : pnpm.

## Organisation de `src/`
```
app/            routes : pages publiques, admin/*, api/*, keystatic
components/     ui (shadcn) · layout · shared · home · reservation · boutique ·
                gift-cards · contact · legal · menu · admin/{offers,orders,seating}
context/        LanguageContext (langue côté client : ?lang= puis localStorage)
lib/            logique métier et accès externes (voir ci-dessous)
types/          types du contenu Keystatic
middleware.ts   protège /admin, /keystatic, /api/keystatic (JWT)
keystatic.config.ts   schéma du CMS (contenu dans content/)
```

`lib/` : `prisma` (client unique), `auth` (JWT admin), `availability` + `seating/*` (disponibilités et plan de salle), `stripe`, `email`, `sms`, `cron`, `codes`, `opening`, `langs` + `translations/*` (UI FR/EN/DE), `utils/*` (dates, formats, validation).

## Flux
- **Contenu** : `content/*.yaml|mdoc` → Keystatic reader dans les pages serveur ; libellés d'interface via `translations`.
- **Réservation** : formulaire → `GET /api/reservations/availability` → `POST /api/reservations` (transaction + blocage 30 min, session Stripe) → webhook Stripe `checkout.session.completed` → confirmation (ou remboursement si la place a été perdue) → email.
- **Chèques cadeaux, offres gourmandes, boutique** : `POST /api/{gift-cards,gourmet-offers,boutique}/checkout` crée l'enregistrement `IN_PROGRESS_PAYMENT` + session Stripe → le webhook l'active/confirme et envoie l'email.
- **Contact** : `POST /api/contact` → base + 2 emails.
- **Admin** : cookie `anov_admin_token` (JWT 8 h) ; chaque route `/api/admin/*` appelle `getAdminFromCookies()`.
- **Crons** (`vercel.json`) : `/api/cron/reminders` (17 h), `gift-card-reminders` et `gourmet-offer-reminders` (9 h), protégés par `x-cron-secret`.

## Base de données (`prisma/schema.prisma`)
`Reservation`, `Table`, `TableCombo`, `RestaurantSettings` (singleton), `DayOverride`, `Event`, `GiftCard`, `GourmetOffer`, `ProductOrder` + `ProductAddress`, `ContactMessage`, `CustomerNote`. Les jours/créneaux d'ouverture sont stockés en JSON (chaîne), lus via `lib/opening`.

## Tests
- `pnpm test:unit` : routes, lib, snapshots du HTML des emails.
- `pnpm test:integration` : PostgreSQL réel, base `anov_test`.
- `pnpm test:e2e` : parcours Playwright ; `pnpm test:visual` : captures des pages publiques (desktop + mobile, FR/EN/DE).
