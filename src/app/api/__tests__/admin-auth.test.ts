import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

const env = { ...process.env };

const post = async (body: unknown) => {
  const { POST } = await import("../admin/auth/route");
  return POST(
    new NextRequest("http://localhost:3000/api/admin/auth", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
};

describe("api/admin/auth", () => {
  beforeEach(() => {
    process.env.ADMIN_LOGIN = "admin";
    process.env.ADMIN_PASSWD = "s3cret";
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    process.env = { ...env };
    vi.useRealTimers();
  });

  it("pose le cookie de session pour des identifiants valides", async () => {
    const res = await post({ username: "admin", password: "s3cret" });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    const cookie = res.cookies.get("anov_admin_token")!;
    expect(cookie.value).toBeTruthy();
    expect(cookie).toMatchObject({
      httpOnly: true,
      sameSite: "lax",
      maxAge: 8 * 3600,
      path: "/",
    });
  });

  it("renvoie 401 pour de mauvais identifiants (sans cookie)", async () => {
    vi.useFakeTimers();
    const pending = post({ username: "admin", password: "wrong" });
    await vi.advanceTimersByTimeAsync(200);
    const res = await pending;

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Identifiants invalides" });
    expect(res.cookies.get("anov_admin_token")).toBeUndefined();
  });

  it("renvoie 500 si les identifiants ne sont pas configurés", async () => {
    delete process.env.ADMIN_PASSWD;
    const res = await post({ username: "admin", password: "s3cret" });
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "Erreur serveur" });
  });

  it("renvoie 500 pour un corps illisible", async () => {
    const res = await post("pas du json");
    expect(res.status).toBe(500);
  });

  it("DELETE efface le cookie", async () => {
    const { DELETE } = await import("../admin/auth/route");
    const res = await DELETE();
    expect(await res.json()).toEqual({ ok: true });
    expect(res.cookies.get("anov_admin_token")).toMatchObject({
      value: "",
      maxAge: 0,
    });
  });
});
