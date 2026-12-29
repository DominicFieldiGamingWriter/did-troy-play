import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { troyFaqItems } from "../lib/faq.ts";

const metadataSource = readFileSync(new URL("../lib/page-metadata.ts", import.meta.url), "utf8");
const seoSource = readFileSync(new URL("../lib/seo.ts", import.meta.url), "utf8");
const homeSource = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
const matchPageSource = readFileSync(new URL("../app/matches/[slug]/page.tsx", import.meta.url), "utf8");
const layoutSource = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8");
const faqPageSource = readFileSync(new URL("../app/faq/page.tsx", import.meta.url), "utf8");
const faqSource = readFileSync(new URL("../lib/faq.ts", import.meta.url), "utf8");

test("hub pages use the approved absolute document titles", () => {
  assert.match(metadataSource, /title: "Troy Parrott Matches: Betis & Ireland \| Did Troy Play\?"/);
  assert.match(metadataSource, /title: "Troy Parrott Stats: Goals & Minutes \| Did Troy Play\?"/);
  assert.match(metadataSource, /title: "Troy Parrott FAQ: Next Match & Stats \| Did Troy Play\?"/);
  assert.match(metadataSource, /title: "About Troy Parrott \| Did Troy Play\?"/);
  assert.match(metadataSource, /title: "Privacy Policy \| Did Troy Play\?"/);
  assert.match(metadataSource, /title: \{ absolute: copy\[page\]\.title \}/);
});

test("homepage and match page titles stay unchanged", () => {
  assert.match(homeSource, /title: \{ absolute: "Did Troy Parrott play\?" \}/);
  assert.match(matchPageSource, /title: `Did Troy play\? \$\{match\.played \? "Yes" : "No"\} – \$\{match\.home\} vs \$\{match\.away\}`/);
});

test("FAQ page omits the match-data source question from content and JSON-LD", () => {
  const items = troyFaqItems();
  assert.equal(items.some((item) => item.question === "Where does the match data come from?"), false);
  assert.equal(items.some((item) => /BSD football API|cached in Supabase/i.test(item.answer)), false);
  assert.doesNotMatch(faqSource, /Where does the match data come from\?/);
  assert.doesNotMatch(faqPageSource, /Where does the match data come from\?/);
  assert.match(faqPageSource, /troyFaqJsonLd\(items\)/);
  assert.match(faqPageSource, /troyFaqItems\(\)/);
});

test("Open Graph and Twitter cards always use the happy Troy share image", () => {
  assert.match(seoSource, /url: "\/og-troy\.jpg"/);
  assert.doesNotMatch(seoSource, /og-troy-serious/);
  assert.match(metadataSource, /const image = TROY_OG_IMAGE;/);
  assert.doesNotMatch(metadataSource, /TROY_OG_IMAGE_SERIOUS|og-troy-serious/);
  assert.match(homeSource, /images: \[TROY_OG_IMAGE\]/);
  assert.match(homeSource, /images: \[TROY_OG_IMAGE\.url\]/);
  assert.doesNotMatch(homeSource, /og-troy-serious|serious/);
  assert.match(layoutSource, /images: \[TROY_OG_IMAGE\]/);
  assert.doesNotMatch(layoutSource, /og-troy-serious/);
});
