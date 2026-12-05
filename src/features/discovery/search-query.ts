import { z } from "zod";

const searchTerm = z.string().trim().max(80).default("");

export function parseSearchQuery(query: string | string[] | undefined) {
  return searchTerm.safeParse(Array.isArray(query) ? query[0] : query);
}
