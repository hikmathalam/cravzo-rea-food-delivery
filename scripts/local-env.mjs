import { existsSync } from "node:fs";

export function loadCravzoEnv() {
  for (const file of [".env.development.local", ".env.local", ".env.development", ".env"]) {
    if (existsSync(file)) process.loadEnvFile(file);
  }
}
