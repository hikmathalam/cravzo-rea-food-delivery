import { z } from "zod";

export const restaurantSlug = z.string().max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const referenceId = z.string().max(100).regex(/^[A-Za-z0-9_-]+$/);
