/* بيولّد sitemap.xml من المحتوى المنشور فعلًا (دروس + امتحانات) + الصفحات الثابتة.
   الاستخدام: node tools/gen-sitemap.mjs
   بيقرا من الدالة العامة public_content_ids على Supabase، فمحتاجش أي مفتاح سري. */
import { writeFileSync } from "node:fs";

const BASE = "https://englirise.github.io";
const API = "https://muylazfwejossqxfxgis.supabase.co";
const KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";

const STATIC_PAGES = [
  "", "courses.html", "faq.html", "stats.html", "english-study-guide.html",
  "free.html", "quiz.html", "pricing.html", "for-teachers.html", "parent.html",
  "grammar.html", "writing.html", "library.html", "terms.html", "privacy.html", "policy.html", "verify.html"
];

async function rpc(name, body = {}) {
  const r = await fetch(`${API}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: KEY, Authorization: `Bearer ${KEY}` },
    body: JSON.stringify(body)
  });
  if (!r.ok) throw new Error(`${name}: HTTP ${r.status}`);
  return r.json();
}

const day = (ts) => (ts ? new Date(ts).toISOString().slice(0, 10) : "");

const ids = await rpc("public_content_ids");
const urls = [];

for (const p of STATIC_PAGES) {
  if (p === "library.html") continue; // المكتبة موقوفة حاليًا
  urls.push({ loc: `${BASE}/${p}`, lastmod: "" });
}
for (const l of ids.lessons || []) urls.push({ loc: `${BASE}/lesson.html?id=${l.id}`, lastmod: day(l.created_at) });
for (const e of ids.exams || []) urls.push({ loc: `${BASE}/exam.html?id=${e.id}`, lastmod: day(e.created_at) });

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${u.loc}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ""}</url>`).join("\n")}
</urlset>
`;
writeFileSync(new URL("../sitemap.xml", import.meta.url), xml);
console.log(`sitemap.xml: ${urls.length} روابط (${(ids.lessons || []).length} درس + ${(ids.exams || []).length} امتحان)`);
