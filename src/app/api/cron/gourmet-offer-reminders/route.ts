import { toIsoDate, formatExpiryDate } from "@/lib/utils/date";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rejectUnauthorizedCron, dayRange } from "@/lib/cron";
import { sendGourmetOfferExpirationReminder } from "@/lib/email";

// Protégé par un secret pour appels Vercel Cron
export async function GET(req: NextRequest) {
  const unauthorized = rejectUnauthorizedCron(req);
  if (unauthorized) return unauthorized;

  const now = new Date();

  // Calculer la date cible : 30 jours à partir d'aujourd'hui
  const { targetDate, startOfDay, endOfDay } = dayRange(30, now);

  // Rechercher les offres gourmandes :
  // - status = ACTIVE (seules les offres actives sont envoyées, pas IN_PROGRESS qui expire en 10min)
  // - expiresAt dans la journée de J + 30 jours (1 mois avant l'expiration)
  // - reminderEmailSent = false (pas encore de rappel envoyé)
  const gourmetOffers = await prisma.gourmetOffer.findMany({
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

  for (const offer of gourmetOffers) {
    const formattedExpiresAt = formatExpiryDate(offer.expiresAt);

    if (offer.recipientEmail) {
      try {
        await sendGourmetOfferExpirationReminder({
          to: offer.recipientEmail,
          code: offer.code,
          offerName: offer.offerName,
          expiresAt: formattedExpiresAt,
        });

        await prisma.gourmetOffer.update({
          where: { id: offer.id },
          data: { reminderEmailSent: true },
        });

        emailsSent++;
        console.log(
          `[Cron Gourmet Offer] Email de rappel envoyé à ${offer.recipientEmail} pour le code ${offer.code}`,
        );
      } catch (err) {
        console.error(`[Cron Gourmet Offer] Email failed for ${offer.id}`, err);
      }
    }
  }

  return NextResponse.json({
    emailsSent,
    dateTarget: toIsoDate(targetDate),
  });
}
