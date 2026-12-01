import { NextRequest, NextResponse } from "next/server";

/**
 * Garde commune des routes cron : réponse 401 si `CRON_SECRET` est défini
 * et qu'aucun des deux en-têtes ne le fournit, sinon `null`.
 * - `Authorization: Bearer <secret>` : envoyé par Vercel Cron
 * - `x-cron-secret: <secret>` : scripts manuels (`pnpm cron:*`)
 */
export function rejectUnauthorizedCron(req: NextRequest): NextResponse | null {
  const secret = process.env.CRON_SECRET;
  if (!secret) return null;

  const bearer = req.headers.get("authorization");
  const custom = req.headers.get("x-cron-secret");
  if (bearer === `Bearer ${secret}` || custom === secret) return null;

  return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
}

/** Journée entière (heure locale) située `daysAhead` jours après `from`. */
export function dayRange(daysAhead: number, from: Date = new Date()) {
  const targetDate = new Date(from);
  targetDate.setDate(targetDate.getDate() + daysAhead);

  const startOfDay = new Date(targetDate);
  startOfDay.setHours(0, 0, 0, 0);

  const endOfDay = new Date(targetDate);
  endOfDay.setHours(23, 59, 59, 999);

  return { targetDate, startOfDay, endOfDay };
}
