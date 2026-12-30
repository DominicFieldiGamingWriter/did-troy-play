import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const homeSource = readFileSync(new URL("../app/troy-play-page.tsx", import.meta.url), "utf8");
const ctaSource = readFileSync(new URL("../app/cta-arrow.tsx", import.meta.url), "utf8");
const ctaCss = readFileSync(new URL("../app/cta-arrow.module.css", import.meta.url), "utf8");
const navSource = readFileSync(new URL("../app/site-nav.tsx", import.meta.url), "utf8");
const footerSource = readFileSync(new URL("../app/footer-nav.tsx", import.meta.url), "utf8");
const scheduleSource = readFileSync(new URL("../app/schedule/page.tsx", import.meta.url), "utf8");
const innerPageSource = readFileSync(new URL("../app/inner-page.tsx", import.meta.url), "utf8");

test("shared CTA label reuses the Player Specials arrow character and inherited styling", () => {
  assert.match(ctaSource, /→/);
  assert.match(ctaSource, /withoutTrailingArrow/);
  assert.match(ctaSource, /ctaLastWord/);
  assert.match(ctaCss, /\.ctaArrow \{/);
  assert.match(ctaCss, /\.ctaLastWord \{/);
  assert.match(ctaCss, /white-space: nowrap;/);
  assert.match(ctaCss, /color: inherit;/);
  assert.match(ctaCss, /font-size: 1em;/);
  assert.match(ctaCss, /font-weight: inherit;/);
});

test("homepage CTA buttons use the shared arrow label", () => {
  assert.match(homeSource, /import CtaLabel from "\.\/cta-arrow"/);
  assert.match(homeSource, /<CtaLabel>\{t\("betOnCurrentMatch"\)\}<\/CtaLabel>/);
  assert.match(homeSource, /<CtaLabel>\{t\("betOnNextMatch"\)\}<\/CtaLabel>/);
  assert.match(homeSource, /<CtaLabel>\{t\("betOnTroyPlayerMarkets"\)\}<\/CtaLabel>/);
  assert.match(homeSource, /<CtaLabel>All of Troy's fixtures & where to watch on Irish TV →<\/CtaLabel>/);
  assert.equal((homeSource.match(/<CtaLabel>/g) ?? []).length, 4);
});

test("plain inline, nav and footer links stay free of CTA arrows", () => {
  assert.doesNotMatch(navSource, /CtaLabel|→/);
  assert.doesNotMatch(footerSource, /CtaLabel|→/);
  assert.doesNotMatch(scheduleSource, /CtaLabel/);
  assert.doesNotMatch(innerPageSource, /CtaLabel/);
  assert.match(scheduleSource, /Check Troy&apos;s line-up and live match status/);
});

test("standalone CTA buttons are centred on desktop and full width on mobile", () => {
  const cssSource = readFileSync(new URL("../app/mockup/mockup.module.css", import.meta.url), "utf8");
  assert.match(cssSource, /\.benAffiliateLink \{[\s\S]*width:fit-content;[\s\S]*margin:14px auto 0;/);
  assert.match(cssSource, /\.playerOddsFooter \{[\s\S]*align-items:center;[\s\S]*justify-content:center;/);
  assert.match(cssSource, /\.playerOddsCta \{[\s\S]*width:fit-content;/);
  assert.match(cssSource, /\.upcomingScheduleFooter \{[\s\S]*display:flex;[\s\S]*justify-content:center;/);
  assert.match(cssSource, /\.upcomingScheduleCta \{[\s\S]*width:fit-content;/);
  assert.match(cssSource, /@media \(max-width:760px\) \{[\s\S]*\.playerOddsCta \{ width:100%; \}/);
  assert.match(cssSource, /\.upcomingScheduleCta \{[\s\S]*width:fit-content;[\s\S]*@media \(max-width:760px\) \{\s*\.upcomingScheduleCta \{\s*align-self:stretch;\s*width:100%;/);
  assert.match(cssSource, /@media \(max-width: 760px\) \{[\s\S]*\.benAffiliateLink \{ width:100%; \}/);
  assert.doesNotMatch(cssSource, /\.playerOddsFooter \{[\s\S]*justify-content:flex-end;/);
});
