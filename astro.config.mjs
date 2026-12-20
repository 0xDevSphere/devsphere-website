// @ts-check
import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";

// Fully static build, served from dist/ by a Cloudflare Worker (wrangler.jsonc).
// When the CMS lands (see CMS.md), add @astrojs/cloudflare and opt only the
// admin route out of prerendering; public pages stay static.
export default defineConfig({
  site: "https://0xdevsphere.vercel.app",
  output: "static",
  // The floating Astro dev toolbar overlaps the page in development.
  devToolbar: { enabled: false },
  prefetch: { prefetchAll: true, defaultStrategy: "hover" },
  build: { inlineStylesheets: "always" },
  vite: { plugins: [tailwindcss()] },
});
