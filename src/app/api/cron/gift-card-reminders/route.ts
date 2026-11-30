import { toIsoDate, formatExpiryDate } from "@/lib/utils/date";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rejectUnauthorizedCron, dayRange } from "@/lib/cron";
import { sendGiftCardExpirationReminder } from "@/lib/email";

// Protégé par un secret pour appels Vercel Cron
export async function GET(req: NextRequest) {
  const unauthorized = rejectUnauthorizedCron(req);
  if (unauthorized) return unauthorized;

  const now = new Date();

  // Calculer la date cible : 30 jours à partir d'aujourd'hui
  const { targetDate, startOfDay, endOfDay } = dayRange(30, now);

  // Rechercher les bons cadeaux :
  // - status = ACTIVE (seuls les bons actifs sont envoyés, pas IN_PROGRESS qui expire en 15min)
  // - expiresAt dans la journée de J + 30 jours (1 mois avant l'expiration)
  // - reminderEmailSent = false (pas encore de rappel envoyé)
  const giftCards = await prisma.giftCard.findMany({
    where: {
      status: "ACTIVE",
      expiresAt: {
        gte: startOfDay,
        lte: endOfDay,
      },
      reminderEmailSent: false,
      recipientEmail: {
        not: null,
      },
    },
  });

  let emailsSent = 0;

  for (const card of giftCards) {
    const formattedExpiresAt = formatExpiryDate(card.expiresAt);

    if (card.recipientEmail) {
      try {
        await sendGiftCardExpirationReminder({
          to: card.recipientEmail,
          code: card.code,
          amount: card.amount,
          expiresAt: formattedExpiresAt,
        });

        await prisma.giftCard.update({
          where: { id: card.id },
          data: { reminderEmailSent: true },
        });

        emailsSent++;
        console.log(
          `[Cron Gift Card] Email de rappel envoyé à ${card.recipientEmail} pour le code ${card.code}`,
        );
      } catch (err) {
        console.error(`[Cron Gift Card] Email failed for ${card.id}`, err);
      }
    }
  }

  return NextResponse.json({
    emailsSent,
    dateTarget: toIsoDate(targetDate),
  });
}
