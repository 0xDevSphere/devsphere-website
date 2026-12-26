// @ts-check
import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";

// Static files plus a small Cloudflare Worker (src/worker.ts) for the home page, the calendar data and the admin panel.
export default defineConfig({
  site: "https://devsphere-web-web.kiseki-kiroku.workers.dev",
  output: "static",
  adapter: cloudflare({ imageService: "passthrough" }),
  session: false, // the admin login keeps its own sessions in the Store
  // The floating Astro dev toolbar overlaps the page in development.
  devToolbar: { enabled: false },
  build: { inlineStylesheets: "always" },
});
