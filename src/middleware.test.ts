import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { middleware, config } from "./middleware";

vi.mock("jose", () => ({ jwtVerify: vi.fn() }));

const request = (path: string, token?: string) =>
  new NextRequest(`http://localhost:3000${path}`, {
    headers: token ? { cookie: `anov_admin_token=${token}` } : {},
  });

const location = (res: Response) => res.headers.get("location");

describe("middleware admin", () => {
  beforeEach(() => vi.mocked(jwtVerify).mockReset());

  it("cible /admin, /keystatic et /api/keystatic", () => {
    expect(config.matcher).toEqual([
      "/admin/:path*",
      "/keystatic/:path*",
      "/api/keystatic/:path*",
    ]);
  });

  it("redirige vers le login (avec next) sans cookie", async () => {
    const res = await middleware(request("/admin/clients?x=1"));
    expect(location(res)).toBe(
      "http://localhost:3000/admin/login?next=%2Fadmin%2Fclients%3Fx%3D1",
    );
  });

  it("redirige si le jeton est invalide ou n'a pas le rôle admin", async () => {
    vi.mocked(jwtVerify).mockRejectedValueOnce(new Error("bad"));
    expect(location(await middleware(request("/admin/tables", "t")))).toContain(
      "/admin/login?next=%2Fadmin%2Ftables",
    );

    vi.mocked(jwtVerify).mockResolvedValueOnce({
      payload: { role: "user" },
    } as never);
    expect(location(await middleware(request("/keystatic", "t")))).toContain(
      "/admin/login?next=%2Fkeystatic",
    );
  });

  it("laisse passer un jeton admin valide", async () => {
    vi.mocked(jwtVerify).mockResolvedValue({
      payload: { role: "admin" },
    } as never);
    const res = await middleware(request("/admin/tables", "t"));
    expect(location(res)).toBeNull();
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });

  describe("/admin/login", () => {
    it("reste accessible sans cookie ou avec un jeton invalide", async () => {
      expect(
        (await middleware(request("/admin/login"))).headers.get(
          "x-middleware-next",
        ),
      ).toBe("1");
      vi.mocked(jwtVerify).mockRejectedValueOnce(new Error("bad"));
      expect(
        (await middleware(request("/admin/login", "t"))).headers.get(
          "x-middleware-next",
        ),
      ).toBe("1");
    });

    it.each([
      ["/admin/login", "/admin/reservation"],
      ["/admin/login?next=/admin/clients", "/admin/clients"],
      ["/admin/login?next=/keystatic", "/keystatic"],
      ["/admin/login?next=/evil", "/admin/reservation"],
      ["/admin/login?next=/admin/login", "/admin/reservation"],
    ])("admin connecté : %s -> %s", async (path, target) => {
      vi.mocked(jwtVerify).mockResolvedValue({
        payload: { role: "admin" },
      } as never);
      const res = await middleware(request(path, "t"));
      expect(location(res)).toBe(`http://localhost:3000${target}`);
    });
  });
});
