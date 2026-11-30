# ANØV — Restaurant

Site vitrine du restaurant (Next.js, Prisma/PostgreSQL, Keystatic CMS) avec réservation payante, chèques cadeaux, offres gourmandes, boutique et administration. Hébergé sur Vercel.

## Démarrage

```bash
pnpm install
cp .env.example .env.local        # puis renseigner les variables
docker compose up -d              # PostgreSQL + Mailcatcher
pnpm prisma migrate dev
pnpm prisma db seed               # optionnel : données de test
pnpm dev
stripe listen --forward-to localhost:3000/api/stripe/webhook   # simule le webhook Stripe
```

Réinitialiser la base : `pnpm prisma migrate reset`.

## Commandes

| Commande | Rôle |
|---|---|
| `pnpm typecheck` | Vérification TypeScript |
| `pnpm lint` / `pnpm lint:fix` | ESLint (sans / avec correction) |
| `pnpm test:unit` | Tests Vitest (couverture) |
| `pnpm test:integration` | Tests Vitest sur PostgreSQL réel (`DATABASE_URL_TEST`) |
| `pnpm test:e2e` | Playwright (nécessite `pnpm build`) |
| `pnpm test:visual` / `test:visual:update` | Non-régression visuelle des pages publiques (références locales) |
| `pnpm cron:reminders` · `cron:gift-card-reminders` · `cron:gourmet-offer-reminders` | Lance un cron à la main |
| `pnpm check:seating` | Détecte les services futurs sans plan de salle faisable |

## Documentation

- [Environnements et variables](docs/ENVIRONMENTS.md)
- [Documentation technique](docs/doc-technique.md)
- [Documentation fonctionnelle](docs/doc-fonctionnelle.md)
