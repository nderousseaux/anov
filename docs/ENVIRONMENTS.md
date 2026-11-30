# Environnements

Trois environnements sont utilisés pour le développement et la production de l'application :

## Dev (développement local)
- Code source sur la machine locale.
- Executé avec `pnpm run dev`.
- Accessible à l'adresse `http://localhost:3000` sur la machine locale.
- Keystatic se mettra à jour sur la branche courante.
- Base de données PostgreSQL locale (container Docker).
- Stripe en mode sandbox, capturé avec un hook local.
- Mails capturés par Mailcatcher (container Docker).
- NEXT_PUBLIC_APP_ENV=development
- Toutes les branches autres que `main` et `staging`.

Les commandes pour le développement explicitées dans le [README](../README.md).

## Staging (pré-production)
- Code source sur la branche `staging`.
- Executé sur un serveur de pré-production, avec `pnpm run build`.
- Accessible à l'adresse `https://anov-staging.nldx.sh`.
- Avec les variables d'environnement définies dans vercel.
<!-- - Keystatic se mettra à jour sur la branche `staging`. -->
<!-- - Base de données PostgreSQL sur le serveur de pré-production, copiée depuis la base de production.
- Stripe en mode sandbox, capturé avec un hook sur le serveur de pré-production.
- Mails capturés par Mailpit, service hébergé sur un serveur perso. -->
- NEXT_PUBLIC_APP_ENV=staging

Récupérer les variables d'environnement du staging :
```bash
# Pull environment variables from "staging":
vercel pull --environment=preview
# Fichier disponible dans .vercel/.env.preview.local
```

Ajouter les variables d'environnement sur le serveur de staging (Vercel) :
```bash
# Add environment variables to "staging":
vercel env add MY_KEY staging
```

Le seul moyen de modifier des variables d'environnement est de le faire via l'interface Vercel.
