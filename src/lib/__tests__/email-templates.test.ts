import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Filet de non-régression : fige le contenu (sujet, expéditeur, HTML) de chaque email.
 * Un refactor des gabarits ne doit changer aucun de ces snapshots.
 */

const sendMail = vi.fn().mockResolvedValue({ messageId: "m1" });

vi.mock("nodemailer", () => ({
  default: { createTransport: vi.fn(() => ({ sendMail })) },
}));

const base = { to: "client@example.com", name: "Jean <Dupont>" };
const order = {
  ...base,
  orderCode: "ANOV-C-1",
  productName: "Thé & Infusions",
  quantity: 2,
  amount: 24.5,
};

async function sent(
  send: (email: typeof import("../email")) => Promise<unknown>,
) {
  vi.resetModules();
  process.env.SMTP_HOST = "smtp.test.com";
  sendMail.mockClear();
  await send(await import("../email"));
  expect(sendMail).toHaveBeenCalledTimes(1);
  const { attachments, ...mail } = sendMail.mock.calls[0][0];
  return { ...mail, attachments: attachments?.map((a: any) => a.filename) };
}

describe("gabarits d'emails (snapshots)", () => {
  beforeEach(() => {
    delete process.env.SMTP_FROM;
    delete process.env.CONTACT_EMAIL;
    delete process.env.RESTAURANT_ADDRESS;
    delete process.env.RESTAURANT_PHONE;
  });

  const cases: Record<
    string,
    (e: typeof import("../email")) => Promise<unknown>
  > = {
    confirmation: (e) =>
      e.sendConfirmationEmail({
        ...base,
        date: "mardi 3 novembre",
        time: "19:30",
        guests: 4,
        icsDate: "2030-11-03",
      }),
    "confirmation avec lien d'annulation": (e) =>
      e.sendConfirmationEmail({
        ...base,
        date: "mardi 3 novembre",
        time: "19:30",
        guests: 4,
        cancelUrl: "https://site.test/reservation/cancel?token=abc&x=1",
        icsDate: "2030-11-03",
      }),
    reminder: (e) =>
      e.sendReminderEmail({
        ...base,
        date: "mardi 3 novembre",
        time: "19:30",
        guests: 4,
        cancelUrl: "https://site.test/cancel?token=abc",
        icsDate: "2030-11-03",
        daysBefore: 2,
      }),
    cancellation: (e) =>
      e.sendCancellationEmail({
        ...base,
        date: "mardi 3 novembre",
        time: "19:30",
      }),
    "reservation indisponible": (e) =>
      e.sendReservationUnavailableEmail({
        ...base,
        date: "mardi 3 novembre",
        time: "19:30",
        refundedCents: 8000,
      }),
    "reservation indisponible sans montant": (e) =>
      e.sendReservationUnavailableEmail({
        ...base,
        date: "mardi 3 novembre",
        time: "19:30",
      }),
    "commande confirmée (retrait)": (e) =>
      e.sendProductOrderConfirmationEmail({
        ...order,
        deliveryMethod: "PICKUP",
      }),
    "commande confirmée (livraison)": (e) =>
      e.sendProductOrderConfirmationEmail({
        ...order,
        deliveryMethod: "DELIVERY",
      }),
    "commande prête (retrait)": (e) =>
      e.sendProductOrderReadyEmail({ ...order, deliveryMethod: "PICKUP" }),
    "commande prête (livraison)": (e) =>
      e.sendProductOrderReadyEmail({ ...order, deliveryMethod: "DELIVERY" }),
    "commande annulée remboursée": (e) =>
      e.sendProductOrderCancelledEmail({ ...order, refunded: true }),
    "commande annulée non remboursée": (e) =>
      e.sendProductOrderCancelledEmail({ ...order, refunded: false }),
    "contact (notification)": (e) =>
      e.sendContactNotification({
        name: "Jean <b>Dupont</b>",
        email: "jean@example.com",
        subject: "Question & réponse",
        message: "Bonjour\nLigne 2 <script>",
      }),
    "contact (confirmation)": (e) => e.sendContactConfirmation(base),
    "chèque cadeau": (e) =>
      e.sendGiftCardEmail({
        to: base.to,
        code: "ANOV-G-AAAA",
        amount: 50,
        personalMessage: "Joyeux anniversaire",
        expiresAt: "15 janvier 2030",
      }),
    "chèque cadeau sans message": (e) =>
      e.sendGiftCardEmail({
        to: base.to,
        code: "ANOV-G-AAAA",
        amount: 50,
        expiresAt: "15 janvier 2030",
      }),
    "chèque cadeau (rappel)": (e) =>
      e.sendGiftCardExpirationReminder({
        to: base.to,
        code: "ANOV-G-AAAA",
        amount: 50,
        expiresAt: "15 janvier 2030",
      }),
    "offre gourmande": (e) =>
      e.sendGourmetOfferEmail({
        to: base.to,
        code: "ANOV-OG-AAAA-BBBB",
        offerName: "Box Macarons",
        offerDescription: "12 macarons",
        personalMessage: "Régalez-vous",
        expiresAt: "15 janvier 2030",
      }),
    "offre gourmande minimale": (e) =>
      e.sendGourmetOfferEmail({
        to: base.to,
        code: "ANOV-OG-AAAA-BBBB",
        offerName: "Box Macarons",
        expiresAt: "15 janvier 2030",
      }),
    "offre gourmande (rappel)": (e) =>
      e.sendGourmetOfferExpirationReminder({
        to: base.to,
        code: "ANOV-OG-AAAA-BBBB",
        offerName: "Box Macarons",
        expiresAt: "15 janvier 2030",
      }),
  };

  for (const [name, send] of Object.entries(cases)) {
    it(name, async () => {
      expect(await sent(send)).toMatchSnapshot();
    });
  }
});
