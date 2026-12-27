// @ts-check
import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
import vercel from "@astrojs/vercel";
import { fileURLToPath } from "node:url";

// Vercel is the host. Cloudflare builds the preview from the same code, and sets WORKERS_CI when it does.
const preview = !!process.env.WORKERS_CI;

// Static files plus a small server function for the home page, the calendar data and the admin panel.
export default defineConfig({
  site: "https://0xdevsphere.vercel.app",
  output: "static",
  adapter: preview ? cloudflare({ imageService: "passthrough" }) : vercel(),
  ...(preview && {
    session: false, // the admin login keeps its own sessions in the Store
    vite: {
      resolve: {
        alias: [
          {
            find: /^\.\/host\/vercel$/,
            replacement: fileURLToPath(new URL("./src/lib/host/cloudflare.ts", import.meta.url)),
          },
        ],
      },
    },
  }),
  // The floating Astro dev toolbar overlaps the page in development.
  devToolbar: { enabled: false },
  build: { inlineStylesheets: "always" },
  // addresses of the old website
  redirects: {
    "/whatsapp": { status: 302, destination: "/" },
    "/experience": { status: 302, destination: "/" },
    "/login": { status: 302, destination: "/" },
    "/core-team": "/#team",
    "/join": "/#join",
  },
});
