#!/usr/bin/env tsx
/**
 * Lance manuellement un cron en appelant sa route API.
 * Usage : tsx scripts/run-cron.ts <reminders|gift-card-reminders|gourmet-offer-reminders>
 */

import { config } from "dotenv";
config({ path: ".env.local" });

async function main() {
  const name = process.argv[2];
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const cronSecret = process.env.CRON_SECRET;

  if (!name || !cronSecret) {
    process.exit(1);
  }

  const res = await fetch(`${baseUrl}/api/cron/${name}`, {
    headers: { "x-cron-secret": cronSecret },
  });

  if (!res.ok) {
    await res.json().catch(() => ({}));
    process.exit(1);
  }

  await res.json();
}

main().catch(() => {
  process.exit(1);
});
