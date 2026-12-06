// Loopback fixture for auth integration. It never calls a hosted project.
import { createHash, createHmac, randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { buildDemoCatalog } from "../../scripts/demo-catalog.mjs";
import { demoPricingRows } from "../../scripts/demo-pricing.mjs";
import { asCustomer, asOrderServer, createCheckoutDatabase } from "../support/checkout-db.mjs";

const users = new Map();
const db = await createCheckoutDatabase();
const accessTokens = new Map();
const catalog = buildDemoCatalog();
const publicCatalog = new Map([
  ["/rest/v1/delivery_zones", catalog.zones],
  ["/rest/v1/categories", catalog.categories],
  ["/rest/v1/restaurants", catalog.restaurants],
  ["/rest/v1/restaurant_delivery_zones", catalog.restaurant_zones],
  ["/rest/v1/menu_items", catalog.menu_items],
  ["/rest/v1/pricing_rules", demoPricingRows],
]);

const serviceKey = "sb_secret_cravzo_fixture";
const serviceRpc = new Map([
  ["cravzo_start_payment", [
    "select public.cravzo_start_payment($1,$2,$3,$4,$5,$6::jsonb,$7,$8::jsonb) as value",
    ({ p_owner, p_key, p_method, p_address, p_location, p_items, p_coupon, p_review }) =>
      [p_owner, p_key, p_method, p_address, p_location, JSON.stringify(p_items), p_coupon, JSON.stringify(p_review)],
  ]],
  ["cravzo_confirm_payment", [
    "select public.cravzo_confirm_payment($1,$2,$3,$4) as value",
    ({ p_owner, p_id, p_action, p_stage_seconds }) => [p_owner, p_id, p_action, p_stage_seconds],
  ]],
  ["cravzo_cancel_order", [
    "select public.cravzo_cancel_order($1,$2) as value",
    ({ p_owner, p_id }) => [p_owner, p_id],
  ]],
]);
const customerRpc = new Map([
  ["cravzo_payment_view", "select public.cravzo_payment_view($1) as value"],
  ["cravzo_order_views", "select public.cravzo_order_views($1) as value"],
]);
const addressColumns = "id, label, line1, line2, postal_code, zone_id";
function json(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json", "X-Supabase-Api-Version": "2024-01-01" });
  res.end(JSON.stringify(data));
}

async function body(req) {
  let raw = "";
  for await (const chunk of req) raw += chunk;
  return raw ? JSON.parse(raw) : {};
}

function findUser(req) {
  const key = req.headers.authorization?.replace(/^Bearer /, "");
  return accessTokens.get(key);
}

function userData(user) {
  return {
    id: user.id, email: user.email, aud: "authenticated", role: "authenticated",
    app_metadata: { provider: "email" },
    user_metadata: { display_name: user.name }, created_at: "2026-12-05T00:00:00.000Z",
  };
}

function session(user) {
  const now = Math.floor(Date.now() / 1_000);
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const header = encode({ alg: "HS256", typ: "JWT" });
  const claims = encode({ sub: user.id, role: "authenticated", aud: "authenticated", iat: now,
    exp: now + 3600, jti: randomUUID() });
  const signature = createHmac("sha256", "cravzo-loopback-fixture").update(header + "." + claims).digest("base64url");
  const access = [header, claims, signature].join(".");
  accessTokens.set(access, user);
  return { access_token: access, refresh_token: randomUUID(), token_type: "bearer", expires_in: 3600, user: userData(user) };
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://127.0.0.1:3101");
    const route = req.method + " " + url.pathname;
    if (route === "GET /auth/v1/settings") return json(res, 200, { external: { email: true } });
    if (req.method === "GET" && publicCatalog.has(url.pathname)) {
      const sort = (url.searchParams.get("order") ?? "").split(",").filter(Boolean);
      const rows = publicCatalog.get(url.pathname).toSorted((left, right) => {
        for (const term of sort) {
          const [field, direction] = term.split(".");
          const a = left[field], b = right[field];
          const difference = typeof a === "number" && typeof b === "number"
            ? a - b : String(a ?? "").localeCompare(String(b ?? ""));
          if (difference) return direction === "desc" ? -difference : difference;
        }
        return 0;
      });
      const offset = Number(url.searchParams.get("offset") ?? 0);
      const limit = Number(url.searchParams.get("limit") ?? rows.length);
      return json(res, 200, rows.slice(offset, offset + limit));
    }

    if (route === "POST /auth/v1/signup") {
      const input = await body(req);
      if (users.has(input.email)) return json(res, 422, { code: "user_already_exists", msg: "Fixture user exists" });
      const user = { id: randomUUID(), email: input.email, name: input.data.display_name,
        password: input.password, confirmed: !input.email.startsWith("verify-") };
      await db.query("insert into auth.users (id,email,raw_user_meta_data) values ($1,$2,$3::jsonb)",
        [user.id, user.email, JSON.stringify({ display_name: user.name })]);
      users.set(user.email, user);
      return json(res, 200, user.confirmed ? session(user) : userData(user));
    }
    if (route === "POST /auth/v1/verify") {
      const { token_hash } = await body(req);
      const user = [...users.values()].find((entry) =>
        createHash("sha256").update(entry.email).digest("hex") === token_hash);
      if (!user || user.confirmed) return json(res, 403, { code: "otp_expired", msg: "Expired fixture token" });
      user.confirmed = true;
      return json(res, 200, session(user));
    }
    if (route === "POST /auth/v1/token" && url.searchParams.get("grant_type") === "password") {
      const input = await body(req);
      const user = users.get(input.email);
      if (!user || user.password !== input.password) {
        return json(res, 400, { code: "invalid_credentials", msg: "Invalid fixture password" });
      }
      if (!user.confirmed) return json(res, 400, { code: "email_not_confirmed", msg: "Unconfirmed fixture email" });
      return json(res, 200, session(user));
    }

    const user = findUser(req);
    if (req.method === "POST" && url.pathname.startsWith("/rest/v1/rpc/")) {
      const name = url.pathname.slice("/rest/v1/rpc/".length);
      const command = serviceRpc.get(name);
      const query = customerRpc.get(name);
      if (command && req.headers.apikey === serviceKey) {
        const input = await body(req);
        const result = await asOrderServer(db, (tx) => tx.query(command[0], command[1](input)));
        return json(res, 200, result.rows[0].value);
      }
      if (query && user) {
        const { p_id } = await body(req);
        const result = await asCustomer(db, user.id, (tx) => tx.query(query, [p_id]));
        return json(res, 200, result.rows[0].value);
      }
      return json(res, 403, { code: "42501", message: "Fixture RPC access denied" });
    }
    if (!user) return json(res, 401, { code: "bad_jwt", msg: "Fixture session missing" });
    if (route === "GET /auth/v1/user") return json(res, 200, userData(user));
    if (route === "POST /auth/v1/logout") {
      accessTokens.delete(req.headers.authorization?.replace(/^Bearer /, ""));
      res.writeHead(204);
      return res.end();
    }
    if (route === "GET /rest/v1/profiles") return json(res, 200, [{ display_name: user.name }]);
    if (route === "GET /rest/v1/addresses") {
      const result = await asCustomer(db, user.id, (tx) =>
        tx.query(`select ${addressColumns} from public.addresses order by created_at desc`));
      return json(res, 200, result.rows);
    }
    if (route === "POST /rest/v1/addresses" || route === "PATCH /rest/v1/addresses") {
      const { label, line1, line2, postal_code, zone_id } = await body(req);
      const values = [label, line1, line2, postal_code, zone_id];
      const add = route.startsWith("POST"), id = url.searchParams.get("id")?.slice(3);
      const result = await asCustomer(db, user.id, (tx) => add
        ? tx.query(`insert into public.addresses (label,line1,line2,postal_code,zone_id) values ($1,$2,$3,$4,$5)
            returning ${addressColumns}`, values)
        : tx.query(`update public.addresses set label=$1,line1=$2,line2=$3,postal_code=$4,zone_id=$5
            where id=$6 returning ${addressColumns}`, [...values, id]));
      return json(res, add ? 201 : 200, add ? result.rows[0] : result.rows);
    }
    return json(res, 404, { code: "not_found", msg: "Fixture route missing" });
  } catch (error) {
    if (error?.code && error?.message) return json(res, 400, { code: error.code, message: error.message });
    return json(res, 400, { code: "invalid_request", msg: "Fixture request invalid" });
  }
});

server.listen(3101, "127.0.0.1");
