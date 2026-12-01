import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { stripe } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";
import {
  sendGiftCardEmail,
  sendGourmetOfferEmail,
  sendProductOrderConfirmationEmail,
} from "@/lib/email";

vi.mock("@/lib/stripe", () => ({
  stripe: { webhooks: { constructEvent: vi.fn() } },
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    giftCard: { findUnique: vi.fn(), update: vi.fn() },
    gourmetOffer: { findUnique: vi.fn(), update: vi.fn() },
    productOrder: { findUnique: vi.fn(), update: vi.fn() },
  },
}));

vi.mock("@/lib/email", () => ({
  sendConfirmationEmail: vi.fn(),
  sendGiftCardEmail: vi.fn().mockResolvedValue({}),
  sendGourmetOfferEmail: vi.fn().mockResolvedValue({}),
  sendProductOrderConfirmationEmail: vi.fn().mockResolvedValue({}),
  sendReservationUnavailableEmail: vi.fn(),
}));

const expiresAt = new Date(2030, 0, 15);

const sendEvent = async (metadata: Record<string, string>) => {
  vi.mocked(stripe.webhooks.constructEvent).mockReturnValue({
    type: "checkout.session.completed",
    data: { object: { id: "cs_1", metadata } },
  } as never);
  const { POST } = await import("../route");
  return POST(
    new NextRequest("http://localhost:3000/api/stripe/webhook", {
      method: "POST",
      headers: { "stripe-signature": "sig" },
      body: "{}",
    }),
  );
};

describe("webhook Stripe : paiements non-réservation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.STRIPE_WEBHOOK_SECRET = "whsec";
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  describe("chèque cadeau", () => {
    const giftCard = {
      id: "g1",
      code: "ANOV-G-AAAA",
      amount: 50,
      recipientEmail: "a@b.fr",
      personalMessage: "Bravo",
      expiresAt,
    };

    it("active le chèque et envoie l'email au destinataire", async () => {
      vi.mocked(prisma.giftCard.findUnique).mockResolvedValue(
        giftCard as never,
      );

      const res = await sendEvent({ type: "gift_card", giftCardId: "g1" });

      expect(res.status).toBe(200);
      expect(prisma.giftCard.update).toHaveBeenCalledWith({
        where: { id: "g1" },
        data: {
          status: "ACTIVE",
          stripeSessionId: "cs_1",
          transactionExpireAt: null,
        },
      });
      expect(sendGiftCardEmail).toHaveBeenCalledWith({
        to: "a@b.fr",
        code: "ANOV-G-AAAA",
        amount: 50,
        personalMessage: "Bravo",
        expiresAt: "15 janvier 2030",
      });
    });

    it("ne fait rien si le chèque est introuvable", async () => {
      vi.mocked(prisma.giftCard.findUnique).mockResolvedValue(null);
      const res = await sendEvent({ type: "gift_card", giftCardId: "nope" });
      expect(res.status).toBe(200);
      expect(prisma.giftCard.update).not.toHaveBeenCalled();
      expect(sendGiftCardEmail).not.toHaveBeenCalled();
    });

    it("répond 200 si seul l'email échoue, 500 si la base échoue (rejeu Stripe)", async () => {
      vi.mocked(prisma.giftCard.findUnique).mockResolvedValue(
        giftCard as never,
      );
      vi.mocked(sendGiftCardEmail).mockRejectedValueOnce(new Error("smtp"));
      expect(
        (await sendEvent({ type: "gift_card", giftCardId: "g1" })).status,
      ).toBe(200);

      vi.mocked(prisma.giftCard.update).mockRejectedValueOnce(new Error("db"));
      expect(
        (await sendEvent({ type: "gift_card", giftCardId: "g1" })).status,
      ).toBe(500);
    });

    it("n'envoie pas d'email sans destinataire", async () => {
      vi.mocked(prisma.giftCard.findUnique).mockResolvedValue({
        ...giftCard,
        recipientEmail: null,
      } as never);
      await sendEvent({ type: "gift_card", giftCardId: "g1" });
      expect(prisma.giftCard.update).toHaveBeenCalled();
      expect(sendGiftCardEmail).not.toHaveBeenCalled();
    });
  });

  describe("offre gourmande", () => {
    const offer = {
      id: "o1",
      code: "ANOV-OG-AAAA-BBBB",
      offerName: "Box",
      offerDescription: null,
      personalMessage: null,
      recipientEmail: "a@b.fr",
      expiresAt,
    };

    it("active l'offre et envoie l'email (sans le prix)", async () => {
      vi.mocked(prisma.gourmetOffer.findUnique).mockResolvedValue(
        offer as never,
      );

      const res = await sendEvent({
        type: "gourmet_offer",
        gourmetOfferId: "o1",
      });

      expect(res.status).toBe(200);
      expect(prisma.gourmetOffer.update).toHaveBeenCalledWith({
        where: { id: "o1" },
        data: {
          status: "ACTIVE",
          stripeSessionId: "cs_1",
          transactionExpireAt: null,
        },
      });
      expect(sendGourmetOfferEmail).toHaveBeenCalledWith({
        to: "a@b.fr",
        code: "ANOV-OG-AAAA-BBBB",
        offerName: "Box",
        offerDescription: undefined,
        personalMessage: undefined,
        expiresAt: "15 janvier 2030",
      });
    });

    it("ne fait rien si l'offre est introuvable, et renvoie 500 si la base échoue", async () => {
      vi.mocked(prisma.gourmetOffer.findUnique).mockResolvedValue(null);
      await sendEvent({ type: "gourmet_offer", gourmetOfferId: "x" });
      expect(prisma.gourmetOffer.update).not.toHaveBeenCalled();

      vi.mocked(prisma.gourmetOffer.findUnique).mockRejectedValueOnce(
        new Error("db"),
      );
      const res = await sendEvent({
        type: "gourmet_offer",
        gourmetOfferId: "o1",
      });
      expect(res.status).toBe(500);
    });
  });

  describe("commande boutique", () => {
    const order = {
      id: "p1",
      code: "ANOV-C-1",
      customerEmail: "c@d.fr",
      customerName: "Jeanne",
      productName: "Thé",
      quantity: 2,
      totalPrice: 24,
      deliveryMethod: "PICKUP",
    };

    it("confirme la commande et envoie l'email client", async () => {
      vi.mocked(prisma.productOrder.findUnique).mockResolvedValue(
        order as never,
      );

      const res = await sendEvent({ type: "product_order", orderId: "p1" });

      expect(res.status).toBe(200);
      expect(prisma.productOrder.update).toHaveBeenCalledWith({
        where: { id: "p1" },
        data: {
          status: "CONFIRMED",
          stripeSessionId: "cs_1",
          transactionExpireAt: null,
        },
      });
      expect(sendProductOrderConfirmationEmail).toHaveBeenCalledWith({
        to: "c@d.fr",
        name: "Jeanne",
        orderCode: "ANOV-C-1",
        productName: "Thé",
        quantity: 2,
        amount: 24,
        deliveryMethod: "PICKUP",
      });
    });

    it("ne fait rien si introuvable, avale les erreurs d'email, renvoie 500 si la base échoue", async () => {
      vi.mocked(prisma.productOrder.findUnique).mockResolvedValue(null);
      await sendEvent({ type: "product_order", orderId: "x" });
      expect(prisma.productOrder.update).not.toHaveBeenCalled();

      vi.mocked(prisma.productOrder.findUnique).mockResolvedValue(
        order as never,
      );
      vi.mocked(sendProductOrderConfirmationEmail).mockRejectedValueOnce(
        new Error("smtp"),
      );
      expect(
        (await sendEvent({ type: "product_order", orderId: "p1" })).status,
      ).toBe(200);
    });
  });
});
