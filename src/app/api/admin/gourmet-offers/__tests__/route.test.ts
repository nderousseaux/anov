import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminFromCookies } from "@/lib/auth";
import { sendGourmetOfferEmail } from "@/lib/email";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    gourmetOffer: {
      count: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  },
}));
vi.mock("@/lib/auth", () => ({ getAdminFromCookies: vi.fn() }));
vi.mock("@/lib/email", () => ({
  sendGourmetOfferEmail: vi.fn().mockResolvedValue({}),
}));

const url = "http://localhost:3000/api/admin/gourmet-offers";
const req = (method: string, body?: unknown, qs = "") =>
  new NextRequest(`${url}${qs}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

describe("/api/admin/gourmet-offers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getAdminFromCookies).mockResolvedValue({ id: 1 } as never);
  });

  describe("authentification", () => {
    it("renvoie 401 sur GET, POST et PATCH sans session admin", async () => {
      vi.mocked(getAdminFromCookies).mockResolvedValue(null);
      const { GET, POST, PATCH } = await import("../route");
      for (const res of [
        await GET(req("GET")),
        await POST(req("POST", {})),
        await PATCH(req("PATCH", {})),
      ]) {
        expect(res.status).toBe(401);
        expect(await res.json()).toEqual({ error: "Non autorisé" });
      }
      expect(prisma.gourmetOffer.findMany).not.toHaveBeenCalled();
    });
  });

  describe("GET", () => {
    it("pagine par 25 et exclut les transactions expirées", async () => {
      vi.mocked(prisma.gourmetOffer.count).mockResolvedValue(60);
      vi.mocked(prisma.gourmetOffer.findMany).mockResolvedValue([] as never);
      const { GET } = await import("../route");

      const res = await GET(
        req("GET", undefined, "?page=3&status=ACTIVE&code=ab"),
      );

      expect(await res.json()).toEqual({
        data: [],
        total: 60,
        page: 3,
        pageSize: 25,
      });
      const args = vi.mocked(prisma.gourmetOffer.findMany).mock.calls[0][0]!;
      expect(args).toMatchObject({
        orderBy: { createdAt: "desc" },
        skip: 50,
        take: 25,
      });
      expect(args.where).toMatchObject({
        status: "ACTIVE",
        code: { contains: "ab", mode: "insensitive" },
      });
      expect((args.where as any).AND).toHaveLength(2);
    });

    it("ramène une page invalide à 1", async () => {
      vi.mocked(prisma.gourmetOffer.count).mockResolvedValue(0);
      vi.mocked(prisma.gourmetOffer.findMany).mockResolvedValue([] as never);
      const { GET } = await import("../route");
      const body = await (await GET(req("GET", undefined, "?page=-4"))).json();
      expect(body.page).toBe(1);
    });
  });

  describe("POST", () => {
    const created = {
      id: "o1",
      code: "ANOV-OGM-AAAA-BBBB",
      offerName: "Box",
      personalMessage: null,
      expiresAt: new Date(2030, 0, 15),
    };

    it.each([
      [{ price: 10 }, "Le nom de l'offre est requis"],
      [{ offerName: "  ", price: 10 }, "Le nom de l'offre est requis"],
      [{ offerName: "X", price: 0 }, "Prix invalide"],
      [{ offerName: "X", price: 5, recipientEmail: "nope" }, "Email invalide"],
    ])("renvoie 400 pour %j", async (body, error) => {
      const { POST } = await import("../route");
      const res = await POST(req("POST", body));
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error });
    });

    it("crée une offre gratuite ACTIVE et envoie l'email au destinataire", async () => {
      vi.mocked(prisma.gourmetOffer.create).mockResolvedValue({
        ...created,
        recipientEmail: "a@b.fr",
      } as never);
      const { POST } = await import("../route");

      const res = await POST(
        req("POST", {
          offerName: " Box ",
          price: "12",
          recipientEmail: "a@b.fr",
        }),
      );

      expect(res.status).toBe(201);
      const { data } = vi.mocked(prisma.gourmetOffer.create).mock.calls[0][0];
      expect(data).toMatchObject({
        offerName: "Box",
        price: 12,
        recipientEmail: "a@b.fr",
        isPaid: false,
        status: "ACTIVE",
      });
      expect(data.code).toMatch(/^ANOV-OGM-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
      expect(sendGourmetOfferEmail).toHaveBeenCalledWith({
        to: "a@b.fr",
        code: "ANOV-OGM-AAAA-BBBB",
        offerName: "Box",
        personalMessage: undefined,
        expiresAt: "15 janvier 2030",
      });
    });

    it("n'envoie pas d'email sans destinataire, et ignore un échec d'envoi", async () => {
      vi.mocked(prisma.gourmetOffer.create).mockResolvedValue({
        ...created,
        recipientEmail: null,
      } as never);
      const { POST } = await import("../route");

      expect(
        (await POST(req("POST", { offerName: "Box", price: 5 }))).status,
      ).toBe(201);
      expect(sendGourmetOfferEmail).not.toHaveBeenCalled();

      vi.mocked(sendGourmetOfferEmail).mockRejectedValueOnce(new Error("smtp"));
      const res = await POST(
        req("POST", { offerName: "Box", price: 5, recipientEmail: "a@b.fr" }),
      );
      expect(res.status).toBe(201);
    });
  });

  describe("PATCH", () => {
    it("exige id et action, rejette une action inconnue", async () => {
      const { PATCH } = await import("../route");
      let res = await PATCH(req("PATCH", { id: "o1" }));
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: "ID et action requis" });
      res = await PATCH(req("PATCH", { id: "o1", action: "zzz" }));
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: "Action invalide" });
    });

    it("validate remet l'offre ACTIVE sans date d'utilisation", async () => {
      vi.mocked(prisma.gourmetOffer.update).mockResolvedValue({
        id: "o1",
      } as never);
      const { PATCH } = await import("../route");
      const res = await PATCH(req("PATCH", { id: "o1", action: "validate" }));
      expect(await res.json()).toEqual({
        success: true,
        gourmetOffer: { id: "o1" },
      });
      expect(prisma.gourmetOffer.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "o1" },
          data: { status: "ACTIVE", usedAt: null },
        }),
      );
    });

    it("markUsed passe l'offre USED avec une date", async () => {
      vi.mocked(prisma.gourmetOffer.update).mockResolvedValue({} as never);
      const { PATCH } = await import("../route");
      await PATCH(req("PATCH", { id: "o1", action: "markUsed" }));
      const { data } = vi.mocked(prisma.gourmetOffer.update).mock.calls[0][0];
      expect(data.status).toBe("USED");
      expect(data.usedAt).toBeInstanceOf(Date);
    });

    it("delete supprime l'offre", async () => {
      const { PATCH } = await import("../route");
      const res = await PATCH(req("PATCH", { id: "o1", action: "delete" }));
      expect(await res.json()).toEqual({ success: true });
      expect(prisma.gourmetOffer.delete).toHaveBeenCalledWith({
        where: { id: "o1" },
      });
    });
  });
});
