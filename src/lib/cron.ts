import { NextRequest, NextResponse } from "next/server";

/**
 * Garde commune des routes cron : réponse 401 si `CRON_SECRET` est défini
 * et que l'en-tête `x-cron-secret` ne correspond pas, sinon `null`.
 */
export function rejectUnauthorizedCron(req: NextRequest): NextResponse | null {
  const cronSecret = req.headers.get("x-cron-secret");
  if (process.env.CRON_SECRET && cronSecret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }
  return null;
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
