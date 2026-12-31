// Facts about the club for search engines (schema.org), built from the same content the page shows.
import type { Site } from "./schema";
import { ordered, settings } from "./site";

/** The home page: the club, the site, the questions, and events that have not ended. */
export async function homeFacts(live: Site, home: URL) {
  const site = await settings(),
    faq = await ordered("faq"),
    today = new Date().toISOString().slice(0, 10),
    club = { "@id": `${home}#club` };
  return [
    {
      "@type": "Organization",
      ...club,
      name: site.name,
      alternateName: "DevSphere RVU",
      description: site.description,
      url: home,
      logo: new URL("/icon-512.png", home),
      email: site.email,
      sameAs: site.socials.map((s) => s.href),
      parentOrganization: { "@type": "CollegeOrUniversity", name: "RV University", url: "https://rvu.edu.in" },
    },
    { "@type": "WebSite", name: site.name, url: home, publisher: club },
    {
      "@type": "FAQPage",
      mainEntity: faq.map((f) => ({
        "@type": "Question",
        name: f.data.question,
        acceptedAnswer: { "@type": "Answer", text: f.data.answer },
      })),
    },
    ...live.events
      .filter((e) => (e.until || e.date) >= today)
      .map((e) => ({
        "@type": "Event",
        name: e.title,
        startDate: e.date,
        endDate: e.until || e.date,
        ...(e.note && { description: e.note }),
        location: { "@type": "Place", name: e.place || "RV University", address: "RV University, Bengaluru, India" },
        organizer: club,
        url: e.link || new URL("/#calendar", home),
      })),
  ];
}
