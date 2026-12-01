import nodemailer, { Transporter } from "nodemailer";

// Générer un fichier .ics pour le calendrier
export function generateICS({
  date,
  time,
  name,
  guests,
  durationMinutes = 90,
}: {
  date: string;
  time: string;
  name: string;
  guests: number;
  durationMinutes?: number;
}): string {
  // Parse la date pour créer l'ID unique ICS
  const dateObj = new Date(date);
  const uid = `${dateObj.getTime()}@anov.fr`;

  // Construire la datetime ICS en heure de Paris (équivalent à UTC+1 ou UTC+2)
  // On utilise un format avec timezone info: YYYYMMDDTHHMMSS avec TZID=Europe/Paris
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, "0");
  const day = String(dateObj.getDate()).padStart(2, "0");

  // Extraire l'heure à partir du paramètre time (format: "19:00" ou "19h00")
  let hours = "19";
  let minutes = "00";
  const timeParts = time.split(/[:h]/).filter(Boolean);
  if (timeParts.length >= 2) {
    hours = String(parseInt(timeParts[0])).padStart(2, "0");
    minutes = String(parseInt(timeParts[1])).padStart(2, "0");
  }

  // Format ICS avec timezone Europe/Paris
  // DTSTAMP doit être en UTC (suffixe 'Z')
  const dtstamp =
    new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";

  // Calculer l'heure de fin en ajoutant la durée du repas
  const durationMs = durationMinutes * 60 * 1000;
  const startDate = new Date(
    Date.parse(`${year}-${month}-${day}T${hours}:${minutes}:00`),
  );
  const endDate = new Date(startDate.getTime() + durationMs);

  // Format ICS avec timezone Europe/Paris
  const dtstart = `${year}${month}${day}T${hours}${minutes}00`;
  const dtendYear = endDate.getFullYear();
  const dtendMonth = String(endDate.getMonth() + 1).padStart(2, "0");
  const dtendDay = String(endDate.getDate()).padStart(2, "0");
  const dtendHours = String(endDate.getHours()).padStart(2, "0");
  const dtendMinutes = String(endDate.getMinutes()).padStart(2, "0");
  const dtend = `${dtendYear}${dtendMonth}${dtendDay}T${dtendHours}${dtendMinutes}00`;

  // Ajouter les props de timezone pour Europe/Paris
  const timezoneProps = `
BEGIN:VTIMEZONE
TZID:Europe/Paris
X-LIC-LOCATION:Europe/Paris
BEGIN:STANDARD
DTSTART:19701026T030000
TZOFFSETFROM:+0200
TZOFFSETTO:+0100
RRULE:FREQ=YEARLY;INTERVAL=1;BYDAY=-1SU;BYMONTH=10
END:STANDARD
BEGIN:DAYLIGHT
DTSTART:19700329T020000
TZOFFSETFROM:+0100
TZOFFSETTO:+0200
RRULE:FREQ=YEARLY;INTERVAL=1;BYDAY=-1SU;BYMONTH=3
END:DAYLIGHT
END:VTIMEZONE
`.trim();

  // Description complète avec Besoin d'annuler et numéro de téléphone + adresse complète
  const description = `Réservation de ${name} pour ${guests} personne${guests > 1 ? "s" : ""}.\n\nLieu: ${RESTAURANT_ADDRESS}\n\nBesoin d'annuler ?\nAppelez-nous au ${RESTAURANT_PHONE}`;

  // Échapper les caractères spéciaux pour iCalendar (backslash, newline, etc.)
  const escapeIcsText = (text: string) => {
    return text
      .replace(/\\/g, "\\\\")
      .replace(/\n/g, "\\n")
      .replace(/,/g, "\\,")
      .replace(/;/g, "\\;")
      .replace(/\r/g, "");
  };

  // LOCATION avec échappement des virgules pour Apple Calendar
  // En iCalendar, les virgules dans LOCATION doivent être échappées avec \
  // Apple Calendar affiche souvent seulement 50-100 caractères pour LOCATION
  // Donc on échappe les virgules avec \, pour préserver l'adresse complète
  const locationValue = RESTAURANT_ADDRESS.replace(/,/g, "\\,");

  return `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//l'Anøv//Reservation//FR
${timezoneProps}
BEGIN:VEVENT
UID:${uid}
DTSTAMP:${dtstamp}
DTSTART;TZID=Europe/Paris:${dtstart}
DTEND;TZID=Europe/Paris:${dtend}
SUMMARY:Réservation chez l'Anøv
DESCRIPTION:${escapeIcsText(description)}
LOCATION:${locationValue}
END:VEVENT
END:VCALENDAR`;
}

// Transporteur nodemailer (créé à la demande pour charger les variables d'environnement)
let transporter: Transporter | null = null;

function getTransporter() {
  if (!transporter && process.env.SMTP_HOST) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || "587"),
      secure: process.env.SMTP_SECURE === "true",
      auth:
        process.env.SMTP_USER && process.env.SMTP_PASSWORD
          ? {
              user: process.env.SMTP_USER,
              pass: process.env.SMTP_PASSWORD,
            }
          : undefined,
    });
  }
  return transporter;
}

// Adresse du restaurant (variable d'environnement)
// On garde l'adresse complète sans guillemets, mais on s'assure que le format est correct
// L'adresse complète sera: 12 Rue de la République, 75001 Paris, France
const RESTAURANT_ADDRESS_RAW = (
  process.env.RESTAURANT_ADDRESS || "12 Rue de la République, 25000 Besançon"
).replace(/^"|"$/g, "");

// Pour l'affichage dans le calendrier, on formate l'adresse pour éviter que Google Calendar ne la tronque
// Google Calendar affiche environ 100-150 caractères pour LOCATION
const RESTAURANT_ADDRESS = RESTAURANT_ADDRESS_RAW;

// Téléphone du restaurant
const RESTAURANT_PHONE = (
  process.env.RESTAURANT_PHONE || "+33 1 45 67 89 00"
).replace(/^"|"$/g, "");

const FROM = process.env.SMTP_FROM || "l'Anøv <noreply@anov.fr>";
const CONTACT_EMAIL = process.env.CONTACT_EMAIL || "contact@anovrestaurant.fr";

// Lien d'annulation en ligne (omis quand aucune URL n'est fournie)
function cancelLink(cancelUrl?: string): string {
  return cancelUrl
    ? `<p style="margin-top:16px;">Vous pouvez aussi <a href="${escapeHtml(cancelUrl)}" style="color:#e3cb6b;">annuler votre réservation en ligne</a>.</p>`
    : "";
}

export async function sendConfirmationEmail({
  to,
  name,
  date,
  time,
  guests,
  cancelUrl,
  icsDate,
  durationMinutes = 90,
}: {
  to: string;
  name: string;
  date: string;
  time: string;
  guests: number;
  cancelUrl?: string;
  icsDate?: string;
  durationMinutes?: number;
}) {
  const t = getTransporter();
  if (!t) {
    return null;
  }

  // Générer le fichier .ics (utiliser icsDate si fourni, sinon date)
  const icsContent = generateICS({
    date: icsDate || date,
    time,
    name,
    guests,
    durationMinutes,
  });

  return t.sendMail({
    from: FROM,
    to,
    subject: `Confirmation de votre réservation — l'Anøv`,
    html: `
      <div style="font-family:Georgia,serif;max-width:600px;margin:auto;color:#1a1a1a;">
        <h1 style="font-size:28px;color:#e3cb6b;margin-bottom:8px;">l'Anøv</h1>
        <h2 style="font-size:20px;font-weight:normal;">Votre réservation est confirmée</h2>
        <p>Bonjour ${escapeHtml(name)},</p>
        <p>Nous avons bien enregistré votre réservation :</p>
        <table style="border-collapse:collapse;width:100%;margin:16px 0;">
          <tr><td style="padding:8px;border-bottom:1px solid #eee;font-weight:bold;">Date</td><td style="padding:8px;border-bottom:1px solid #eee;">${date}</td></tr>
          <tr><td style="padding:8px;border-bottom:1px solid #eee;font-weight:bold;">Heure</td><td style="padding:8px;border-bottom:1px solid #eee;">${time}</td></tr>
          <tr><td style="padding:8px;font-weight:bold;">Couverts</td><td style="padding:8px;">${guests} personne${guests > 1 ? "s" : ""}</td></tr>
        </table>
        <p style="margin-top:16px;">Besoin d&apos;annuler ?<br/>
          Appelez-nous au <a href="tel:${RESTAURANT_PHONE}" style="color:#e3cb6b;">${RESTAURANT_PHONE}</a>
        </p>${cancelLink(cancelUrl)}
        <hr style="border:none;border-top:1px solid #eee;margin:24px 0;"/>
        <p style="color:#888;font-size:13px;">l'Anøv — · Besançon</p>
      </div>
    `,
    attachments: [
      {
        filename: "reservation.ics",
        content: icsContent,
        contentType: "text/calendar; charset=utf-8",
      },
    ],
  });
}

export async function sendReminderEmail({
  to,
  name,
  date,
  time,
  guests,
  cancelUrl,
  icsDate,
  durationMinutes = 90,
  daysBefore = 1,
}: {
  to: string;
  name: string;
  date: string;
  time: string;
  guests: number;
  cancelUrl: string;
  icsDate?: string;
  durationMinutes?: number;
  daysBefore?: number;
}) {
  const t = getTransporter();
  if (!t) {
    // Email service disabled - SMTP not configured
    return null;
  }

  // Générer le fichier .ics (utiliser icsDate si fourni, sinon date)
  const icsContent = generateICS({
    date: icsDate || date,
    time,
    name,
    guests,
    durationMinutes,
  });

  // Message différent selon le nombre de jours avant
  const messageIntro =
    daysBefore === 1
      ? "Votre réservation est prévue demain"
      : `Votre réservation est prévue dans ${daysBefore} jours`;

  return t.sendMail({
    from: FROM,
    to,
    subject: `Rappel — Votre réservation chez l'Anøv`,
    html: `
      <div style="font-family:Georgia,serif;max-width:600px;margin:auto;color:#1a1a1a;">
        <h1 style="font-size:28px;color:#e3cb6b;margin-bottom:8px;">l'Anøv</h1>
        <h2 style="font-size:20px;font-weight:normal;">Rappel de votre réservation</h2>
        <p>Bonjour ${escapeHtml(name)},</p>
        <p>Nous vous rappelons votre prochaine réservation :</p>
        <table style="border-collapse:collapse;width:100%;margin:16px 0;">
          <tr><td style="padding:8px;border-bottom:1px solid #eee;font-weight:bold;">Date</td><td style="padding:8px;border-bottom:1px solid #eee;">${date}</td></tr>
          <tr><td style="padding:8px;border-bottom:1px solid #eee;font-weight:bold;">Heure</td><td style="padding:8px;border-bottom:1px solid #eee;">${time}</td></tr>
          <tr><td style="padding:8px;font-weight:bold;">Couverts</td><td style="padding:8px;">${guests} personne${guests > 1 ? "s" : ""}</td></tr>
        </table>
        <p style="margin-top:16px;">${messageIntro}.</p>
        <p style="margin-top:16px;">Besoin d&apos;annuler ou modifier ?<br/>
          Appelez-nous au <a href="tel:${RESTAURANT_PHONE}" style="color:#e3cb6b;">${RESTAURANT_PHONE}</a>
        </p>${cancelLink(cancelUrl)}
        <hr style="border:none;border-top:1px solid #eee;margin:24px 0;"/>
        <p style="color:#888;font-size:13px;">l'Anøv — · Besançon</p>
      </div>
    `,
    attachments: [
      {
        filename: "reservation.ics",
        content: icsContent,
        contentType: "text/calendar; charset=utf-8",
      },
    ],
  });
}

export async function sendCancellationEmail({
  to,
  name,
  date,
  time,
}: {
  to: string;
  name: string;
  date: string;
  time: string;
}) {
  const t = getTransporter();
  if (!t) {
    // Email service disabled - SMTP not configured
    return null;
  }

  return t.sendMail({
    from: FROM,
    to,
    subject: `Annulation de votre réservation — l'Anøv`,
    html: `
      <div style="font-family:Georgia,serif;max-width:600px;margin:auto;color:#1a1a1a;">
        <h1 style="font-size:28px;color:#e3cb6b;margin-bottom:8px;">l'Anøv</h1>
        <h2 style="font-size:20px;font-weight:normal;">Réservation annulée</h2>
        <p>Bonjour ${escapeHtml(name)},</p>
        <p>Votre réservation du <strong>${date} à ${time}</strong> a bien été annulée.</p>
        <p>Pour toute information, appelez-nous au <a href="tel:${RESTAURANT_PHONE}" style="color:#e3cb6b;">${RESTAURANT_PHONE}</a>.</p>
        <hr style="border:none;border-top:1px solid #eee;margin:24px 0;"/>
        <p style="color:#888;font-size:13px;">l'Anøv — · Besançon</p>
      </div>
    `,
  });
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Email envoyé quand un paiement est arrivé mais que la place n'était plus disponible
 * (cas limite : traitement du paiement tardif, place prise entre-temps). La réservation est
 * annulée et le paiement remboursé : à n'envoyer qu'une fois le remboursement effectué.
 */
export async function sendReservationUnavailableEmail({
  to,
  name,
  date,
  time,
  refundedCents,
}: {
  to: string;
  name: string;
  date: string;
  time: string;
  /** Montant remboursé, en centimes (omis du message s'il est inconnu). */
  refundedCents?: number | null;
}) {
  const t = getTransporter();
  if (!t) {
    return null;
  }

  const amount =
    refundedCents && refundedCents > 0
      ? ` de <strong>${(refundedCents / 100).toFixed(2).replace(".", ",")}&nbsp;€</strong>`
      : "";

  return t.sendMail({
    from: FROM,
    to,
    subject: `Votre réservation n'a pas pu être confirmée — l'Anøv`,
    html: `
      <div style="font-family:Georgia,serif;max-width:600px;margin:auto;color:#1a1a1a;">
        <h1 style="font-size:28px;color:#e3cb6b;margin-bottom:8px;">l'Anøv</h1>
        <h2 style="font-size:20px;font-weight:normal;">Nous sommes désolés, votre réservation n&apos;a pas pu être confirmée</h2>
        <p>Bonjour ${escapeHtml(name)},</p>
        <p>La table que nous vous avions réservée pour le <strong>${date} à ${time}</strong> n&apos;était plus disponible au moment où votre paiement a été validé. Nous n&apos;avons donc pas pu confirmer votre réservation.</p>
        <p>Votre paiement a été <strong>intégralement remboursé</strong>${amount}. Selon votre banque, le montant apparaîtra sur votre compte sous quelques jours ouvrés.</p>
        <p>Vous pouvez réserver un autre créneau sur notre site, ou nous appeler au <a href="tel:${RESTAURANT_PHONE}" style="color:#e3cb6b;">${RESTAURANT_PHONE}</a> : nous ferons tout notre possible pour vous accueillir.</p>
        <hr style="border:none;border-top:1px solid #eee;margin:24px 0;"/>
        <p style="color:#888;font-size:13px;">l'Anøv — · Besançon</p>
      </div>
    `,
  });
}

// Fonction pour les commandes produits
export async function sendProductOrderConfirmationEmail({
  to,
  name,
  orderCode,
  productName,
  quantity,
  amount,
  deliveryMethod,
}: {
  to: string;
  name: string;
  orderCode: string;
  productName: string;
  quantity: number;
  amount: number;
  deliveryMethod: "PICKUP" | "DELIVERY";
}) {
  const t = getTransporter();
  if (!t) {
    // Email service disabled - SMTP not configured
    return null;
  }

  // Pour le retrait au restaurant, on affiche un message plus clair avec l'adresse
  const isPickup = deliveryMethod === "PICKUP";
  const deliveryMethodLabel = isPickup
    ? "À retirer au restaurant"
    : "Livraison à domicile";
  const deliveryDetails = isPickup
    ? `Vous pouvez venir retirer votre commande au restaurant:<br><strong>${RESTAURANT_ADDRESS}</strong>`
    : "Votre commande vous sera livrée à l&apos;adresse indiquée.";

  return t.sendMail({
    from: FROM,
    to,
    subject: `Confirmation de votre commande — l'Anøv`,
    html: `
      <div style="font-family:Georgia,serif;max-width:600px;margin:auto;color:#1a1a1a;">
        <h1 style="font-size:28px;color:#e3cb6b;margin-bottom:8px;">l'Anøv</h1>
        <h2 style="font-size:20px;font-weight:normal;">Votre commande est confirmée</h2>
        <p>Bonjour ${escapeHtml(name)},</p>
        <p>Nous avons bien enregistré votre commande :</p>
        <table style="border-collapse:collapse;width:100%;margin:16px 0;">
          <tr><td style="padding:8px;border-bottom:1px solid #eee;font-weight:bold;">Référence</td><td style="padding:8px;border-bottom:1px solid #eee;">${escapeHtml(orderCode)}</td></tr>
          <tr><td style="padding:8px;border-bottom:1px solid #eee;font-weight:bold;">Article</td><td style="padding:8px;border-bottom:1px solid #eee;">${escapeHtml(productName)}</td></tr>
          <tr><td style="padding:8px;border-bottom:1px solid #eee;font-weight:bold;">Quantité</td><td style="padding:8px;border-bottom:1px solid #eee;">${quantity}</td></tr>
          <tr><td style="padding:8px;border-bottom:1px solid #eee;font-weight:bold;">Montant</td><td style="padding:8px;border-bottom:1px solid #eee;">${amount}€</td></tr>
          <tr><td style="padding:8px;font-weight:bold;">Méthode</td><td style="padding:8px;">${deliveryMethodLabel}</td></tr>
        </table>
        <div style="background:#f8f4e8;padding:16px;border-radius:8px;margin:16px 0;">
          <p style="margin:0;font-size:15px;">${deliveryDetails}</p>
        </div>
        <p style="margin-top:16px;">Pour toute information concernant votre commande, appelez-nous au <a href="tel:${RESTAURANT_PHONE}" style="color:#e3cb6b;">${RESTAURANT_PHONE}</a>.</p>
        <hr style="border:none;border-top:1px solid #eee;margin:24px 0;"/>
        <p style="color:#888;font-size:13px;">l'Anøv — · Besançon</p>
      </div>
    `,
  });
}

// Nouvelles fonctions pour le formulaire de contact

export async function sendContactNotification({
  name,
  email,
  subject,
  message,
}: {
  name: string;
  email: string;
  subject: string;
  message: string;
}) {
  const t = getTransporter();
  if (!t) {
    // Email service disabled - SMTP not configured
    return null;
  }

  return t.sendMail({
    from: FROM,
    to: CONTACT_EMAIL,
    replyTo: email,
    subject: `[Contact l'Anøv] ${subject}`,
    html: `
      <div style="font-family:Georgia,serif;max-width:600px;margin:auto;color:#1a1a1a;">
        <h1 style="font-size:28px;color:#e3cb6b;margin-bottom:8px;">l'Anøv</h1>
        <h2 style="font-size:20px;font-weight:normal;">Nouveau message de contact</h2>
        <table style="border-collapse:collapse;width:100%;margin:16px 0;">
          <tr><td style="padding:8px;border-bottom:1px solid #eee;font-weight:bold;">Nom</td><td style="padding:8px;border-bottom:1px solid #eee;">${escapeHtml(name)}</td></tr>
          <tr><td style="padding:8px;border-bottom:1px solid #eee;font-weight:bold;">Email</td><td style="padding:8px;border-bottom:1px solid #eee;">${escapeHtml(email)}</td></tr>
          <tr><td style="padding:8px;border-bottom:1px solid #eee;font-weight:bold;">Sujet</td><td style="padding:8px;border-bottom:1px solid #eee;">${escapeHtml(subject)}</td></tr>
        </table>
        <div style="padding:16px;background:#f5f5f5;border-left:4px solid #e3cb6b;margin:16px 0;">
          <p style="margin:0;white-space:pre-wrap;">${escapeHtml(message)}</p>
        </div>
        <hr style="border:none;border-top:1px solid #eee;margin:24px 0;"/>
        <p style="color:#888;font-size:13px;">Pour répondre, utilisez l'adresse : ${escapeHtml(email)}</p>
      </div>
    `,
  });
}

export async function sendContactConfirmation({
  to,
  name,
}: {
  to: string;
  name: string;
}) {
  const t = getTransporter();
  if (!t) {
    // Email service disabled - SMTP not configured
    return null;
  }

  return t.sendMail({
    from: FROM,
    to,
    subject: `Message reçu — l'Anøv`,
    html: `
      <div style="font-family:Georgia,serif;max-width:600px;margin:auto;color:#1a1a1a;">
        <h1 style="font-size:28px;color:#e3cb6b;margin-bottom:8px;">l'Anøv</h1>
        <h2 style="font-size:20px;font-weight:normal;">Nous avons bien reçu votre message</h2>
        <p>Bonjour ${escapeHtml(name)},</p>
        <p>Merci de nous avoir contactés. Nous avons bien reçu votre message et nous vous répondrons dans les plus brefs délais.</p>
        <p>À très bientôt !</p>
        <hr style="border:none;border-top:1px solid #eee;margin:24px 0;"/>
        <p style="color:#888;font-size:13px;">l'Anøv — · Besançon</p>
      </div>
    `,
  });
}

// Fonctions pour les commandes produits

export async function sendProductOrderReadyEmail({
  to,
  name,
  orderCode,
  productName,
  quantity,
  amount,
  deliveryMethod,
}: {
  to: string;
  name: string;
  orderCode: string;
  productName: string;
  quantity: number;
  amount: number;
  deliveryMethod: "PICKUP" | "DELIVERY";
}) {
  const t = getTransporter();
  if (!t) {
    // Email service disabled - SMTP not configured
    return null;
  }

  // Message selon le mode de livraison
  const isDelivery = deliveryMethod === "DELIVERY";
  const title = isDelivery
    ? "Votre commande est envoyée"
    : "Votre commande est prête";
  const details = isDelivery
    ? "Votre commande a été envoyée et est en cours de livraison."
    : "Votre commande est prête à être retirée au restaurant.";
  const restaurantAddress = isDelivery
    ? "à l'adresse indiquée"
    : `au restaurant:<br><strong>${RESTAURANT_ADDRESS}</strong>`;

  return t.sendMail({
    from: FROM,
    to,
    subject: `${title} — l'Anøv`,
    html: `
      <div style="font-family:Georgia,serif;max-width:600px;margin:auto;color:#1a1a1a;">
        <h1 style="font-size:28px;color:#e3cb6b;margin-bottom:8px;">l'Anøv</h1>
        <h2 style="font-size:20px;font-weight:normal;">${title}</h2>
        <p>Bonjour ${escapeHtml(name)},</p>
        <p>${details}</p>
        <table style="border-collapse:collapse;width:100%;margin:16px 0;">
          <tr><td style="padding:8px;border-bottom:1px solid #eee;font-weight:bold;">Référence</td><td style="padding:8px;border-bottom:1px solid #eee;">${escapeHtml(orderCode)}</td></tr>
          <tr><td style="padding:8px;border-bottom:1px solid #eee;font-weight:bold;">Article</td><td style="padding:8px;border-bottom:1px solid #eee;">${escapeHtml(productName)}</td></tr>
          <tr><td style="padding:8px;border-bottom:1px solid #eee;font-weight:bold;">Quantité</td><td style="padding:8px;border-bottom:1px solid #eee;">${quantity}</td></tr>
          <tr><td style="padding:8px;font-weight:bold;">Montant</td><td style="padding:8px;">${amount}€</td></tr>
        </table>
        <div style="background:#f8f4e8;padding:16px;border-radius:8px;margin:16px 0;">
          <p style="margin:0;font-size:15px;">
            ${
              isDelivery
                ? "Vous pouvez suivre l&apos;état de votre livraison avec le numéro de suivi qui vous a été communiqué."
                : "Vous pouvez venir retirer votre commande " +
                  restaurantAddress +
                  ". Nous attendons votre venue !"
            }
          </p>
        </div>
        <p style="margin-top:16px;">Pour toute information concernant votre commande, appelez-nous au <a href="tel:${RESTAURANT_PHONE}" style="color:#e3cb6b;">${RESTAURANT_PHONE}</a>.</p>
        <hr style="border:none;border-top:1px solid #eee;margin:24px 0;"/>
        <p style="color:#888;font-size:13px;">l'Anøv — · Besançon</p>
      </div>
    `,
  });
}

/**
 * Envoie un email d'annulation (et remboursement le cas échéant) d'une commande produit
 */
export async function sendProductOrderCancelledEmail({
  to,
  name,
  orderCode,
  productName,
  quantity,
  amount,
  refunded,
}: {
  to: string;
  name: string;
  orderCode: string;
  productName: string;
  quantity: number;
  amount: number;
  refunded: boolean;
}) {
  const t = getTransporter();
  if (!t) {
    // Email service disabled - SMTP not configured
    return null;
  }

  const title = refunded
    ? "Commande annulée et remboursée"
    : "Commande annulée";
  const details = refunded
    ? `Votre commande a été annulée et remboursée. Le montant de <strong>${amount}€</strong> vous sera recrédité sous quelques jours ouvrés.`
    : "Votre commande a été annulée.";

  return t.sendMail({
    from: FROM,
    to,
    subject: `${title} — l'Anøv`,
    html: `
      <div style="font-family:Georgia,serif;max-width:600px;margin:auto;color:#1a1a1a;">
        <h1 style="font-size:28px;color:#e3cb6b;margin-bottom:8px;">l'Anøv</h1>
        <h2 style="font-size:20px;font-weight:normal;">${title}</h2>
        <p>Bonjour ${escapeHtml(name)},</p>
        <p>${details}</p>
        <table style="border-collapse:collapse;width:100%;margin:16px 0;">
          <tr><td style="padding:8px;border-bottom:1px solid #eee;font-weight:bold;">Référence</td><td style="padding:8px;border-bottom:1px solid #eee;">${escapeHtml(orderCode)}</td></tr>
          <tr><td style="padding:8px;border-bottom:1px solid #eee;font-weight:bold;">Article</td><td style="padding:8px;border-bottom:1px solid #eee;">${escapeHtml(productName)}</td></tr>
          <tr><td style="padding:8px;border-bottom:1px solid #eee;font-weight:bold;">Quantité</td><td style="padding:8px;border-bottom:1px solid #eee;">${quantity}</td></tr>
          <tr><td style="padding:8px;font-weight:bold;">Montant</td><td style="padding:8px;">${amount}€</td></tr>
        </table>
        <p style="margin-top:16px;">Pour toute information concernant votre commande, appelez-nous au <a href="tel:${RESTAURANT_PHONE}" style="color:#e3cb6b;">${RESTAURANT_PHONE}</a>.</p>
        <hr style="border:none;border-top:1px solid #eee;margin:24px 0;"/>
        <p style="color:#888;font-size:13px;">l'Anøv — · Besançon</p>
      </div>
    `,
  });
}

// Fonctions pour les chèques cadeaux

/**
 * Envoie un email de rappel 1 mois avant l'expiration d'un bon cadeau
 */
export async function sendGiftCardExpirationReminder({
  to,
  code,
  amount,
  expiresAt,
}: {
  to: string;
  code: string;
  amount: number;
  expiresAt: string;
}) {
  const t = getTransporter();
  if (!t) {
    // Email service disabled - SMTP not configured
    return null;
  }

  return t.sendMail({
    from: FROM,
    to,
    subject: `Rappel — Votre chèque cadeau expire bientôt l'Anøv`,
    html: `
      <div style="font-family:Georgia,serif;max-width:600px;margin:auto;color:#1a1a1a;">
        <h1 style="font-size:28px;color:#e3cb6b;margin-bottom:8px;">l'Anøv</h1>
        <h2 style="font-size:20px;font-weight:normal;">Rappel d'expiration</h2>
        <p>Bonjour,</p>
        <p>Ce chèque cadeau arrive à expiration sous peu :</p>
        <div style="background:#f8f4e8;padding:24px;border-radius:8px;margin:24px 0;text-align:center;">
          <p style="font-size:14px;color:#888;margin:0 0 8px 0;">Montant du chèque cadeau</p>
          <p style="font-size:36px;color:#e3cb6b;font-weight:bold;margin:0 0 16px 0;">${amount}€</p>
          <p style="font-size:14px;color:#888;margin:0 0 8px 0;">Code du chèque cadeau</p>
          <p style="font-size:24px;color:#1a1a1a;font-weight:bold;letter-spacing:2px;margin:0;font-family:monospace;">${code}</p>
        </div>
        <p><strong>Date d'expiration :</strong> ${expiresAt}</p>
        <p style="margin-top:16px;">
          Ce chèque cadeau sera <strong>expiré</strong> après cette date et ne pourra plus être utilisé.
        </p>
        <p style="margin-top:16px;">
          Vous pouvez l'utiliser avant cette date pour toute consommation chez l'Anøv.
        </p>
        <hr style="border:none;border-top:1px solid #eee;margin:24px 0;"/>
        <p style="color:#888;font-size:13px;">l'Anøv — · Besançon</p>
      </div>
    `,
  });
}

export async function sendGiftCardEmail({
  to,
  code,
  amount,
  personalMessage,
  expiresAt,
}: {
  to: string;
  code: string;
  amount: number;
  personalMessage?: string;
  expiresAt: string;
}) {
  const t = getTransporter();
  if (!t) {
    // Email service disabled - SMTP not configured
    return null;
  }

  return t.sendMail({
    from: FROM,
    to,
    subject: `Vous avez reçu un chèque cadeau l'Anøv`,
    html: `
      <div style="font-family:Georgia,serif;max-width:600px;margin:auto;color:#1a1a1a;">
        <h1 style="font-size:28px;color:#e3cb6b;margin-bottom:8px;">l'Anøv</h1>
        <h2 style="font-size:20px;font-weight:normal;">Vous avez reçu un chèque cadeau !</h2>
        ${
          personalMessage
            ? `
          <div style="padding:16px;background:#f5f5f5;border-left:4px solid #e3cb6b;margin:16px 0;">
            <p style="margin:0;white-space:pre-wrap;font-style:italic;">${escapeHtml(personalMessage)}</p>
          </div>
        `
            : ""
        }
        <p>Félicitations ! Vous avez reçu un chèque cadeau pour une expérience gastronomique chez l'Anøv.</p>
        <div style="background:#f8f4e8;padding:24px;border-radius:8px;margin:24px 0;text-align:center;">
          <p style="font-size:14px;color:#888;margin:0 0 8px 0;">Montant du chèque cadeau</p>
          <p style="font-size:36px;color:#e3cb6b;font-weight:bold;margin:0 0 16px 0;">${amount}€</p>
          <p style="font-size:14px;color:#888;margin:0 0 8px 0;">Code du chèque cadeau</p>
          <p style="font-size:24px;color:#1a1a1a;font-weight:bold;letter-spacing:2px;margin:0;font-family:monospace;">${code}</p>
        </div>
        <p><strong>Comment utiliser votre chèque cadeau :</strong></p>
        <ol style="line-height:1.8;">
          <li>Réservez votre table sur notre site ou par téléphone</li>
          <li>Présentez ce code lors de votre visite</li>
          <li>Profitez de votre expérience gastronomique !</li>
        </ol>
        <p style="color:#888;font-size:13px;margin-top:24px;">
          Valable jusqu'au ${expiresAt}<br/>
          Ce chèque cadeau est valable pour toute consommation chez l'Anøv.
        </p>
        <hr style="border:none;border-top:1px solid #eee;margin:24px 0;"/>
        <p style="color:#888;font-size:13px;">l'Anøv — · Besançon</p>
      </div>
    `,
  });
}

export async function sendGourmetOfferExpirationReminder({
  to,
  code,
  offerName,
  expiresAt,
}: {
  to: string;
  code: string;
  offerName: string;
  expiresAt: string;
}) {
  const t = getTransporter();
  if (!t) {
    // Email service disabled - SMTP not configured
    return null;
  }

  return t.sendMail({
    from: FROM,
    to,
    subject: `Rappel — Votre offre gourmande expire bientôt l'Anøv`,
    html: `
      <div style="font-family:Georgia,serif;max-width:600px;margin:auto;color:#1a1a1a;">
        <h1 style="font-size:28px;color:#e3cb6b;margin-bottom:8px;">l'Anøv</h1>
        <h2 style="font-size:20px;font-weight:normal;">Rappel d'expiration</h2>
        <p>Bonjour,</p>
        <p>Cette offre gourmande arrive à expiration sous peu :</p>
        <div style="background:#f8f4e8;padding:24px;border-radius:8px;margin:24px 0;text-align:center;">
          <p style="font-size:14px;color:#888;margin:0 0 8px 0;">Offre gourmande</p>
          <p style="font-size:28px;color:#e3cb6b;font-weight:bold;margin:0 0 16px 0;">${escapeHtml(offerName)}</p>
          <p style="font-size:14px;color:#888;margin:0 0 8px 0;">Code de l'offre</p>
          <p style="font-size:24px;color:#1a1a1a;font-weight:bold;letter-spacing:2px;margin:0;font-family:monospace;">${code}</p>
        </div>
        <p><strong>Date d'expiration :</strong> ${expiresAt}</p>
        <p style="margin-top:16px;">
          Cette offre gourmande sera <strong>expirée</strong> après cette date et ne pourra plus être utilisée.
        </p>
        <p style="margin-top:16px;">
          Vous pouvez l'utiliser avant cette date pour toute réservation chez l'Anøv.
        </p>
        <hr style="border:none;border-top:1px solid #eee;margin:24px 0;"/>
        <p style="color:#888;font-size:13px;">l'Anøv — · Besançon</p>
      </div>
    `,
  });
}

export async function sendGourmetOfferEmail({
  to,
  code,
  offerName,
  offerDescription,
  personalMessage,
  expiresAt,
}: {
  to: string;
  code: string;
  offerName: string;
  offerDescription?: string;
  personalMessage?: string;
  expiresAt: string;
}) {
  const t = getTransporter();
  if (!t) {
    // Email service disabled - SMTP not configured
    return null;
  }

  // Le prix n'est volontairement jamais affiché dans cet email
  return t.sendMail({
    from: FROM,
    to,
    subject: `Vous avez reçu une offre gourmande l'Anøv`,
    html: `
      <div style="font-family:Georgia,serif;max-width:600px;margin:auto;color:#1a1a1a;">
        <h1 style="font-size:28px;color:#e3cb6b;margin-bottom:8px;">l'Anøv</h1>
        <h2 style="font-size:20px;font-weight:normal;">Vous avez reçu une offre gourmande !</h2>
        ${
          personalMessage
            ? `
          <div style="padding:16px;background:#f5f5f5;border-left:4px solid #e3cb6b;margin:16px 0;">
            <p style="margin:0;white-space:pre-wrap;font-style:italic;">${escapeHtml(personalMessage)}</p>
          </div>
        `
            : ""
        }
        <p>Félicitations ! Vous avez reçu une offre gourmande pour une expérience culinaire signature chez l'Anøv.</p>
        <div style="background:#f8f4e8;padding:24px;border-radius:8px;margin:24px 0;text-align:center;">
          <p style="font-size:14px;color:#888;margin:0 0 8px 0;">Offre gourmande</p>
          <p style="font-size:28px;color:#e3cb6b;font-weight:bold;margin:0 0 8px 0;">${escapeHtml(offerName)}</p>
          ${
            offerDescription
              ? `<p style="font-size:14px;color:#555;margin:0 0 16px 0;">${escapeHtml(offerDescription)}</p>`
              : ""
          }
          <p style="font-size:14px;color:#888;margin:0 0 8px 0;">Code de l'offre</p>
          <p style="font-size:24px;color:#1a1a1a;font-weight:bold;letter-spacing:2px;margin:0;font-family:monospace;">${code}</p>
        </div>
        <p><strong>Comment utiliser votre offre gourmande :</strong></p>
        <ol style="line-height:1.8;">
          <li>Réservez votre table sur notre site ou par téléphone</li>
          <li>Présentez ce code lors de votre visite</li>
          <li>Profitez de votre expérience gastronomique !</li>
        </ol>
        <p style="color:#888;font-size:13px;margin-top:24px;">
          Valable jusqu'au ${expiresAt}<br/>
          Cette offre gourmande est valable pour toute réservation chez l'Anøv.
        </p>
        <hr style="border:none;border-top:1px solid #eee;margin:24px 0;"/>
        <p style="color:#888;font-size:13px;">l'Anøv — · Besançon</p>
      </div>
    `,
  });
}
