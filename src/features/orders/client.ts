export async function requestOrder<T>(path: string, request?: RequestInit) {
  const response = await fetch(path, { cache: "no-store", ...request });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error ?? "The request could not be completed. Try again.");
  return data as T;
}

export function orderCommand(body?: unknown): RequestInit {
  return body === undefined ? { method: "POST" } : {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
  };
}
