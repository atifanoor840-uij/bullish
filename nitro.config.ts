import { defineConfig } from "nitro";

// Browsers keep these files for a day, so repeat visits do not ask for them again.
// Do not add /payouts/** or /start/**: those patterns also match the pages with the same name.
const headers = { "cache-control": "public, max-age=86400, stale-while-revalidate=604800" };

export default defineConfig({
  routeRules: {
    "/landing/**": { headers },
    "/reviews/**": { headers },
    "/flags/**": { headers },
    "/platforms/**": { headers },
  },
});
