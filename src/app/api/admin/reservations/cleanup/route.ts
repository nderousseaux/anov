import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminFromCookies } from "@/lib/auth";

export async function DELETE(_req: NextRequest) {
  const admin = await getAdminFromCookies();
  if (!admin)
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });

  // Annuler toutes les réservations (PENDING_PAYMENT, CONFIRMED, COMPLETED)
  // Ne pas annuler les réservations déjà CANCELLED
  await prisma.reservation.updateMany({
    where: {
      status: {
        in: ["PENDING_PAYMENT", "CONFIRMED", "COMPLETED"],
      },
    },
    data: {
      status: "CANCELLED",
    },
  });

  return NextResponse.json({ message: "ok" });
}
