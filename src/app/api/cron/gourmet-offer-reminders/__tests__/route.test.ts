import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendGourmetOfferExpirationReminder } from "@/lib/email";

vi.mock("@/lib/prisma", () => ({
  prisma: { gourmetOffer: { findMany: vi.fn(), update: vi.fn() } },
}));

vi.mock("@/lib/email", () => ({
  sendGourmetOfferExpirationReminder: vi.fn().mockResolvedValue({}),
}));

const call = async (headers: Record<string, string> = {}) => {
  const { GET } = await import("../route");
  return GET(
    new NextRequest("http://localhost:3000/api/cron/gourmet-offer-reminders", {
      headers,
    }),
  );
};

describe("GET /api/cron/gourmet-offer-reminders", () => {
  const original = process.env.CRON_SECRET;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.mocked(prisma.gourmetOffer.findMany).mockResolvedValue([]);
  });

  afterEach(() => {
    if (original === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = original;
  });

  it("renvoie 401 si le secret est faux ou absent", async () => {
    process.env.CRON_SECRET = "s3cret";
    const bad: Record<string, string>[] = [{ "x-cron-secret": "nope" }, {}];
    for (const headers of bad) {
      const res = await call(headers);
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: "Non autorisé" });
    }
    expect(prisma.gourmetOffer.findMany).not.toHaveBeenCalled();
  });

  it("est ouvert quand CRON_SECRET n'est pas défini", async () => {
    delete process.env.CRON_SECRET;
    expect((await call()).status).toBe(200);
  });

  it("cherche les offres ACTIVE qui expirent dans 30 jours sans rappel", async () => {
    delete process.env.CRON_SECRET;
    const res = await call();
    const body = await res.json();

    const { where } = vi.mocked(prisma.gourmetOffer.findMany).mock.calls[0][0]!;
    expect(where).toMatchObject({
      status: "ACTIVE",
      reminderEmailSent: false,
      recipientEmail: { not: null },
    });
    const { gte, lte } = where!.expiresAt as { gte: Date; lte: Date };
    expect(gte.getHours()).toBe(0);
    expect(lte.getHours()).toBe(23);
    expect(lte.getTime() - gte.getTime()).toBe(86399999);
    const inDays = Math.round((gte.getTime() - Date.now()) / 86400000);
    expect(inDays).toBeGreaterThanOrEqual(29);
    expect(inDays).toBeLessThanOrEqual(30);
    expect(body.emailsSent).toBe(0);
    expect(body.dateTarget).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("envoie le rappel puis marque l'offre, et compte les envois", async () => {
    delete process.env.CRON_SECRET;
    vi.mocked(prisma.gourmetOffer.findMany).mockResolvedValue([
      {
        id: "o1",
        code: "ANOV-OG-AAAA-BBBB",
        offerName: "Box",
        recipientEmail: "a@b.fr",
        expiresAt: new Date(2030, 0, 15),
      },
    ] as never);

    const body = await (await call()).json();

    expect(sendGourmetOfferExpirationReminder).toHaveBeenCalledWith({
      to: "a@b.fr",
      code: "ANOV-OG-AAAA-BBBB",
      offerName: "Box",
      expiresAt: "15 janvier 2030",
    });
    expect(prisma.gourmetOffer.update).toHaveBeenCalledWith({
      where: { id: "o1" },
      data: { reminderEmailSent: true },
    });
    expect(body.emailsSent).toBe(1);
  });

  it("n'écrit rien et ne compte pas l'offre si l'envoi échoue", async () => {
    delete process.env.CRON_SECRET;
    vi.mocked(prisma.gourmetOffer.findMany).mockResolvedValue([
      {
        id: "o1",
        code: "C",
        offerName: "Box",
        recipientEmail: "a@b.fr",
        expiresAt: new Date(2030, 0, 15),
      },
    ] as never);
    vi.mocked(sendGourmetOfferExpirationReminder).mockRejectedValueOnce(
      new Error("smtp"),
    );

    const body = await (await call()).json();

    expect(prisma.gourmetOffer.update).not.toHaveBeenCalled();
    expect(body.emailsSent).toBe(0);
  });
});
