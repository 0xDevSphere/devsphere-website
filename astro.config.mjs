// @ts-check
import { defineConfig } from "astro/config";
import vercel from "@astrojs/vercel";

// Static files plus a small Vercel function for the home page, the calendar data and the admin panel.
export default defineConfig({
  site: "https://0xdevsphere.vercel.app",
  output: "static",
  adapter: vercel(),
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
