# ANØV

Next.js 15 + Prisma + Keystatic + Stripe, pnpm. Voir `README.md` (commandes) et `docs/` (environnements, technique).

## Conventions
- Imports via l'alias `@/` ; composants par domaine (`src/components/<domaine>`), logique métier dans `src/lib`, routes dans `src/app`.
- `"use client"` seulement si nécessaire. Chaque route `/api/admin/*` vérifie `getAdminFromCookies()`.
- Aucune validation de schéma partagée : réutiliser `lib/utils/validate`, `lib/codes`, `lib/cron`, `lib/utils/{date,format}`.
- Ne pas modifier `prisma/schema.prisma`/migrations ni le format de `content/` sans accord.
- Vérifier avant commit : `pnpm typecheck && pnpm lint && pnpm test:unit && pnpm build`. Les captures visuelles (`pnpm test:visual`) servent aux changements d'UI ; relancer `pnpm build` avant, et vérifier qu'aucun `next start` ancien ne tourne.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- For codebase questions, first run `graphify query "<question>"` when graphify-out/graph.json exists. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
