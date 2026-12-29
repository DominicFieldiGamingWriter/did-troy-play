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
const schedulePageSource = readFileSync(new URL("../app/schedule/page.tsx", import.meta.url), "utf8");
const matchesPageSource = readFileSync(new URL("../app/matches/page.tsx", import.meta.url), "utf8");
const statsPageSource = readFileSync(new URL("../app/stats/page.tsx", import.meta.url), "utf8");
const aboutPageSource = readFileSync(new URL("../app/about/page.tsx", import.meta.url), "utf8");
const privacyPageSource = readFileSync(new URL("../app/privacy/page.tsx", import.meta.url), "utf8");

function jpegSize(buf) {
  let i = 2;
  while (i < buf.length - 8) {
    if (buf[i] !== 0xff) {
      i += 1;
      continue;
    }
    const marker = buf[i + 1];
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    }
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) {
      i += 2;
      continue;
    }
    i += 2 + buf.readUInt16BE(i + 2);
  }
  return null;
}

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
  assert.doesNotMatch(metadataSource, /TROY_OG_IMAGE_SERIOUS|og-troy-serious|og-schedule/);
  assert.match(homeSource, /images: \[TROY_OG_IMAGE\]/);
  assert.match(homeSource, /images: \[TROY_OG_IMAGE\.url\]/);
  assert.doesNotMatch(homeSource, /og-troy-serious|serious|og-schedule/);
  assert.match(layoutSource, /images: \[TROY_OG_IMAGE\]/);
  assert.doesNotMatch(layoutSource, /og-troy-serious|og-schedule/);
  for (const source of [matchesPageSource, statsPageSource, faqPageSource, aboutPageSource, privacyPageSource, matchPageSource]) {
    assert.doesNotMatch(source, /og-schedule/);
  }
});

test("schedule page uses the dedicated 1200x630 Open Graph and Twitter share image", () => {
  const og = readFileSync(new URL("../public/og-schedule.jpg", import.meta.url));
  const defaultOg = readFileSync(new URL("../public/og-troy.jpg", import.meta.url));
  assert.equal(og[0], 0xff);
  assert.equal(og[1], 0xd8);
  assert.deepEqual(jpegSize(og), { width: 1200, height: 630 });
  assert.equal(og.equals(defaultOg), false);
  assert.match(seoSource, /url: "\/og-schedule\.jpg"/);
  assert.match(seoSource, /width: 1200/);
  assert.match(seoSource, /height: 630/);
  assert.match(seoSource, /Where to watch Troy Parrott in Ireland: 2026\/27 schedule and Irish TV guide/);
  assert.match(schedulePageSource, /TROY_SCHEDULE_OG_IMAGE/);
  assert.match(schedulePageSource, /absoluteUrl\(TROY_SCHEDULE_OG_IMAGE\.url\)/);
  assert.match(schedulePageSource, /width: TROY_SCHEDULE_OG_IMAGE\.width/);
  assert.match(schedulePageSource, /height: TROY_SCHEDULE_OG_IMAGE\.height/);
  assert.match(schedulePageSource, /alt: TROY_SCHEDULE_OG_IMAGE\.alt/);
  assert.match(schedulePageSource, /card: "summary_large_image"/);
  assert.match(schedulePageSource, /images: \[absoluteUrl\(TROY_SCHEDULE_OG_IMAGE\.url\)\]/);
  assert.doesNotMatch(schedulePageSource, /og-troy\.jpg/);
});
