import { describe, it, expect, vi, beforeEach } from "vitest";
import { prisma } from "@/lib/prisma";
import { stripe } from "@/lib/stripe";

vi.mock("@/lib/stripe", () => ({
  stripe: {
    checkout: {
      sessions: {
        create: vi.fn().mockResolvedValue({
          id: "cs_test123",
          url: "https://checkout.stripe.com/test",
        }),
      },
    },
  },
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    gourmetOffer: {
      create: vi.fn().mockResolvedValue({ id: "offer-1" }),
      update: vi.fn().mockResolvedValue({}),
    },
  },
}));

const post = async (body: unknown) => {
  const { POST } = await import("../route");
  return POST(
    new Request("http://localhost:3000/api/gourmet-offers/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
};

const valid = {
  offerName: "Box Macarons",
  offerDescription: "12 macarons",
  price: "35.5",
  name: "  Jeanne  ",
  recipientEmail: "jeanne@example.com",
  personalMessage: "Joyeux anniversaire",
};

describe("POST /api/gourmet-offers/checkout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_BASE_URL = "https://site.test";
  });

  it.each([
    [{ price: 10 }, "Nom et prix de l'offre requis"],
    [{ offerName: "X" }, "Nom et prix de l'offre requis"],
    [{ offerName: "X", price: "abc" }, "Prix invalide"],
    [{ offerName: "X", price: -5 }, "Prix invalide"],
    [{ offerName: "X", price: 10 }, "Email du destinataire requis"],
    [
      { offerName: "X", price: 10, recipientEmail: "pas-un-email" },
      "Email invalide",
    ],
  ])("renvoie 400 pour %j", async (body, error) => {
    const res = await post(body);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error });
    expect(prisma.gourmetOffer.create).not.toHaveBeenCalled();
  });

  it("crée l'offre en attente de paiement puis la session Stripe", async () => {
    const res = await post(valid);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      sessionId: "cs_test123",
      url: "https://checkout.stripe.com/test",
    });

    const data = vi.mocked(prisma.gourmetOffer.create).mock.calls[0][0]
      .data as Record<string, any>;
    expect(data).toMatchObject({
      offerName: "Box Macarons",
      offerDescription: "12 macarons",
      offerImage: null,
      price: 35.5,
      name: "Jeanne",
      recipientEmail: "jeanne@example.com",
      personalMessage: "Joyeux anniversaire",
      isPaid: true,
      status: "IN_PROGRESS_PAYMENT",
    });
    expect(data.code).toMatch(/^ANOV-OG-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    const monthsAhead =
      (data.expiresAt.getFullYear() - new Date().getFullYear()) * 12 +
      data.expiresAt.getMonth() -
      new Date().getMonth();
    expect(monthsAhead).toBe(12);
    const holdMinutes =
      (data.transactionExpireAt.getTime() - Date.now()) / 60000;
    expect(holdMinutes).toBeGreaterThan(9);
    expect(holdMinutes).toBeLessThanOrEqual(10);

    expect(prisma.gourmetOffer.update).toHaveBeenCalledWith({
      where: { id: "offer-1" },
      data: { stripeSessionId: "cs_test123" },
    });
  });

  it("construit la session Stripe (montant en centimes, metadata, URLs)", async () => {
    await post(valid);

    const args = vi.mocked(stripe.checkout.sessions.create).mock
      .calls[0][0] as Record<string, any>;
    expect(args.mode).toBe("payment");
    expect(args.payment_method_types).toEqual(["card"]);
    expect(args.line_items[0].price_data.unit_amount).toBe(3550);
    expect(args.line_items[0].price_data.currency).toBe("eur");
    expect(args.line_items[0].price_data.product_data).toMatchObject({
      name: "Box Macarons",
      description: "Offre Gourmande ANØV",
      images: ["https://site.test/assets/boutique/macarons.png"],
    });
    expect(args.metadata).toEqual({
      type: "gourmet_offer",
      gourmetOfferId: "offer-1",
    });
    expect(args.success_url).toBe(
      "https://site.test/boutique/succes?type=gourmet-offer&session_id={CHECKOUT_SESSION_ID}",
    );
    expect(args.cancel_url).toBe("https://site.test/boutique");
  });

  it("nettoie les query params d'une image absolue", async () => {
    await post({ ...valid, offerImage: "https://cdn.test/img.png?w=10&q=5" });
    const args = vi.mocked(stripe.checkout.sessions.create).mock
      .calls[0][0] as Record<string, any>;
    expect(args.line_items[0].price_data.product_data.images).toEqual([
      "https://cdn.test/img.png",
    ]);
  });

  it("renvoie 500 si Stripe échoue", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.mocked(stripe.checkout.sessions.create).mockRejectedValueOnce(
      new Error("boom"),
    );
    const res = await post(valid);
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({
      error: "Erreur lors de la création de la session de paiement",
    });
  });
});
