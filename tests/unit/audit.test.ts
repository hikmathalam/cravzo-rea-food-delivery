import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as confirmPayment } from "@/app/api/payment/confirm/route";
import { getCurrentSession } from "@/features/auth/session";
import { JsonBodyError, readJsonBody, sameOrigin } from "@/lib/http-request";

vi.mock("@/features/auth/session", () => ({ getCurrentSession: vi.fn() }));

afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const endpoint = "https://shop.example.test/api/payment/confirm";
const paymentId = "95762934-c829-4b24-a207-20930709fc57";

function command(body: string, extra: Record<string, string> = {}) {
  return new Request(endpoint, { method: "POST", body, headers: { "content-type": "application/json", ...extra } });
}

describe("API request boundaries", () => {
  it("accepts the app origin and rejects sibling sites or an unrelated Origin", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://shop.example.test");
    expect(sameOrigin(command("{}", { origin: "https://shop.example.test", "sec-fetch-site": "same-origin" }))).toBe(true);
    expect(sameOrigin(command("{}", { origin: "https://sibling.example.test", "sec-fetch-site": "same-site" }))).toBe(false);
    expect(sameOrigin(command("{}", { origin: "https://different.example.org" }))).toBe(false);
    expect(sameOrigin(command("{}", { origin: "null" }))).toBe(false);
    expect(sameOrigin(command("{}"))).toBe(true);
  });

  it("validates media type, JSON syntax and byte length even without a Content-Length header", async () => {
    await expect(readJsonBody(command('{"ok":true}'), 16)).resolves.toEqual({ ok: true });
    await expect(readJsonBody(command("[invalid"), 16)).rejects.toMatchObject({ status: 400, code: "INVALID_JSON" });
    await expect(readJsonBody(command("{}", { "content-type": "text/plain" }), 16)).rejects.toMatchObject({
      status: 415, code: "UNSUPPORTED_MEDIA_TYPE",
    });
    const oversized = command(JSON.stringify({ value: "🍕".repeat(200) }));
    expect(oversized.headers.has("content-length")).toBe(false);
    await expect(readJsonBody(oversized, 512)).rejects.toBeInstanceOf(JsonBodyError);
    await expect(readJsonBody(command("{}", { "content-length": "1000" }), 512))
      .rejects.toMatchObject({ status: 413, code: "BODY_TOO_LARGE" });
  });

  it("returns a generic payment error when the private backend sends internal details", async () => {
    vi.mocked(getCurrentSession).mockResolvedValue({
      user: { id: "1f356638-d96b-49c8-ac38-b6400deb8e5c" },
    } as NonNullable<Awaited<ReturnType<typeof getCurrentSession>>>);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://db.example.test");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_audit_fixture");
    vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_audit_fixture");
    const upstreamMessage = "internal marker with sb_secret_audit_fixture";
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ message: upstreamMessage }, { status: 500 })));

    const response = await confirmPayment(command(JSON.stringify({ paymentId, action: "approve" })));
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ code: "SERVICE_UNAVAILABLE", error: "Order services are unavailable. Try again shortly." });
  });
});
