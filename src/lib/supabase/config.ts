import { z } from "zod";

const keys = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"] as const;
const [urlKey, publishableKey] = keys;
const exampleValues: Record<(typeof keys)[number], string> = {
  NEXT_PUBLIC_SUPABASE_URL: "https://your-project-ref.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "your-publishable-key",
};

const schema = z.object({
  [urlKey]: z.url().transform((value) => new URL(value)).refine((url) => {
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    return (url.protocol === "https:" || (url.protocol === "http:" && local)) &&
      url.pathname === "/" && !url.username && !url.password && !url.search && !url.hash;
  }),
  [publishableKey]: z.string().regex(/^sb_publishable_[A-Za-z0-9_-]+$/),
});

type Env = Readonly<Record<string, string | undefined>>;

export type SupabaseConfig =
  | { status: "unconfigured" }
  | { status: "invalid"; fields: (typeof keys)[number][] }
  | { status: "configured"; url: string; publishableKey: string };

export function readSupabaseConfig(env: Env): SupabaseConfig {
  const values = {
    [urlKey]: env[urlKey]?.trim(),
    [publishableKey]: env[publishableKey]?.trim(),
  };
  const isMissing = (key: (typeof keys)[number]) => !values[key] || values[key] === exampleValues[key];

  if (keys.every(isMissing)) return { status: "unconfigured" };

  const result = schema.safeParse({
    [urlKey]: isMissing(urlKey) ? undefined : values[urlKey],
    [publishableKey]: isMissing(publishableKey) ? undefined : values[publishableKey],
  });
  if (!result.success) {
    const fields = keys.filter((key) => result.error.issues.some((issue) => issue.path[0] === key));
    return { status: "invalid", fields };
  }

  return {
    status: "configured",
    url: result.data[urlKey].origin,
    publishableKey: result.data[publishableKey],
  };
}

// Next.js only inlines public values referenced with literal property access.
export function getPublicSupabaseConfig() {
  return readSupabaseConfig({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
}

export function requirePublicSupabaseConfig() {
  const config = getPublicSupabaseConfig();
  if (config.status !== "configured") {
    throw new Error("Set a Supabase project URL and publishable key before using the client.");
  }
  return config;
}
