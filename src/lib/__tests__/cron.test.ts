import { describe, it, expect, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { rejectUnauthorizedCron, dayRange } from "../cron";

const req = (headers: Record<string, string> = {}) =>
  new NextRequest("http://localhost:3000/api/cron/x", { headers });

describe("rejectUnauthorizedCron", () => {
  const original = process.env.CRON_SECRET;
  afterEach(() => {
    if (original === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = original;
  });

  it("laisse passer quand CRON_SECRET n'est pas défini", () => {
    delete process.env.CRON_SECRET;
    expect(rejectUnauthorizedCron(req())).toBeNull();
  });

  it("accepte x-cron-secret (scripts manuels)", () => {
    process.env.CRON_SECRET = "s3cret";
    expect(
      rejectUnauthorizedCron(req({ "x-cron-secret": "s3cret" })),
    ).toBeNull();
  });

  it("accepte Authorization: Bearer (Vercel Cron)", () => {
    process.env.CRON_SECRET = "s3cret";
    expect(
      rejectUnauthorizedCron(req({ authorization: "Bearer s3cret" })),
    ).toBeNull();
  });

  it.each([
    [{}],
    [{ "x-cron-secret": "nope" }],
    [{ authorization: "Bearer nope" }],
    [{ authorization: "s3cret" }],
  ])("renvoie 401 pour %j", async (headers) => {
    process.env.CRON_SECRET = "s3cret";
    const res = rejectUnauthorizedCron(req(headers as Record<string, string>));
    expect(res?.status).toBe(401);
    expect(await res?.json()).toEqual({ error: "Non autorisé" });
  });
});

describe("dayRange", () => {
  it("couvre la journée entière située N jours plus tard", () => {
    const from = new Date(2030, 0, 15, 17, 42);
    const { targetDate, startOfDay, endOfDay } = dayRange(30, from);

    expect(targetDate.getMonth()).toBe(1);
    expect(targetDate.getDate()).toBe(14);
    expect(startOfDay.getTime()).toBe(
      new Date(2030, 1, 14, 0, 0, 0, 0).getTime(),
    );
    expect(endOfDay.getTime()).toBe(
      new Date(2030, 1, 14, 23, 59, 59, 999).getTime(),
    );
    expect(from.getDate()).toBe(15); // `from` n'est pas modifié
  });
});
