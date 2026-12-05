import { z } from "zod";

const appOrigin = z.url().transform((input) => new URL(input)).refine((url) => {
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  return (url.protocol === "https:" || (url.protocol === "http:" && loopback)) &&
    url.pathname === "/" && !url.username && !url.password && !url.search && !url.hash;
});

export function readAppOrigin(value?: string) {
  const result = appOrigin.safeParse(value?.trim() || "http://127.0.0.1:3000");
  return result.success ? result.data.origin : null;
}
