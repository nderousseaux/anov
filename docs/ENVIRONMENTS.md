# Environnements

| | Dev | Staging | Production |
|---|---|---|---|
| Code | toute branche sauf `main`/`staging` | branche `staging` | branche `main` |
| Lancement | `pnpm dev` | déploiement Vercel | déploiement Vercel |
| URL | `http://localhost:3000` | `https://anov-staging.nldx.sh` | — |
| Base | PostgreSQL (Docker) | Neon | Neon |
| Stripe | sandbox + `stripe listen` | sandbox | production |
| Emails | Mailcatcher (`localhost:1080`) | SMTP | SMTP |
| Keystatic | local, branche courante | GitHub App | GitHub App |
| `NEXT_PUBLIC_APP_ENV` | `development` | `staging` | — |

Seules `main` et `staging` sont construites par Vercel (`vercel.json`). Les variables se modifient uniquement dans l'interface Vercel.

```bash
vercel pull --environment=preview   # récupère les variables dans .vercel/.env.preview.local
vercel env add MY_KEY staging
```

## Variables d'environnement

| Groupe | Variables |
|---|---|
| Général | `NEXT_PUBLIC_APP_ENV`, `NEXT_PUBLIC_BASE_URL`, `RESTAURANT_ADDRESS`, `RESTAURANT_PHONE` |
| Auth admin | `NEXTAUTH_SECRET` (signature du JWT), `ADMIN_LOGIN`, `ADMIN_PASSWD` |
| Crons | `CRON_SECRET` (en-tête `x-cron-secret`) |
| Base | `DATABASE_URL`, `DB_PASSWORD` (Docker local), `DATABASE_URL_TEST` (tests d'intégration) |
| Keystatic | `KEYSTATIC_GITHUB_CLIENT_ID`, `KEYSTATIC_GITHUB_CLIENT_SECRET`, `KEYSTATIC_SECRET`, `NEXT_PUBLIC_KEYSTATIC_GITHUB_APP_SLUG` |
| Emails | `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`, `CONTACT_EMAIL` |
| SMS (Twilio) | `TWILO_SID`, `TWILO_AUTH`, `TWILO_PHONE_NUMBER` (orthographe du code) |
| Stripe | `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` |
