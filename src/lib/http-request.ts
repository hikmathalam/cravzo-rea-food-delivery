import { readAppOrigin } from "./auth-origin";

export function sameOrigin(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  if (site === "cross-site" || site === "same-site") return false;
  const origin = request.headers.get("origin");
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  return origin === null || origin === new URL(request.url).origin ||
    (Boolean(appUrl) && origin === readAppOrigin(appUrl));
}

export class JsonBodyError extends Error {
  constructor(readonly status: 400 | 413 | 415, readonly code: string, message: string) {
    super(message);
  }
}

const invalidJson = () => new JsonBodyError(400, "INVALID_JSON", "Enter valid JSON.");
const oversized = () => new JsonBodyError(413, "BODY_TOO_LARGE", "The request is too large.");

export async function readJsonBody(request: Request, maxBytes: number): Promise<unknown> {
  const mediaType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (mediaType !== "application/json") {
    throw new JsonBodyError(415, "UNSUPPORTED_MEDIA_TYPE", "Send a JSON request.");
  }
  const contentLength = request.headers.get("content-length");
  if (contentLength && Number(contentLength) > maxBytes) throw oversized();
  const reader = request.body?.getReader();
  if (!reader) throw invalidJson();

  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let text = "";
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > maxBytes) throw oversized();
      text += decoder.decode(chunk.value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } catch (cause) {
    void reader.cancel().catch(() => {});
    throw cause instanceof JsonBodyError ? cause : invalidJson();
  } finally {
    reader.releaseLock();
  }
}
