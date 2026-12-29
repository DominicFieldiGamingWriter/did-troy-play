import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FOOTER_LINKS, isCurrentFooterPage } from "../lib/footer-nav.ts";

const footerSource = readFileSync(new URL("../app/site-footer.tsx", import.meta.url), "utf8");
const innerPageSource = readFileSync(new URL("../app/inner-page.tsx", import.meta.url), "utf8");
const homeSource = readFileSync(new URL("../app/troy-play-page.tsx", import.meta.url), "utf8");
const navSource = readFileSync(new URL("../app/site-nav.tsx", import.meta.url), "utf8");

test("footer links match the site routes and omit the current page", () => {
  assert.deepEqual(
    FOOTER_LINKS.map((link) => [link.href, link.label]),
    [
      ["/", "Home"],
      ["/matches", "Matches"],
      ["/schedule", "Schedule"],
      ["/stats", "Season"],
      ["/faq", "FAQ"],
      ["/about", "About"],
      ["/privacy", "Privacy"]
    ]
  );
  for (const link of FOOTER_LINKS) {
    assert.match(navSource, new RegExp(`href: "${link.href}", label: "${link.label}"`));
  }
  assert.doesNotMatch(navSource, /Season stats|About Troy/);
  assert.doesNotMatch(
    readFileSync(new URL("../lib/footer-nav.ts", import.meta.url), "utf8"),
    /Season stats|About Troy/
  );

  assert.equal(isCurrentFooterPage("/", "/"), true);
  assert.equal(isCurrentFooterPage("/matches", "/"), false);
  assert.equal(isCurrentFooterPage("/stats", "/"), false);
  assert.equal(isCurrentFooterPage("/about", "/"), false);
  assert.equal(isCurrentFooterPage("/privacy", "/"), false);
  assert.equal(isCurrentFooterPage("/schedule", "/"), false);
  assert.equal(isCurrentFooterPage("/faq", "/"), false);
  assert.equal(isCurrentFooterPage("/matches", "/matches"), true);
  assert.equal(isCurrentFooterPage("/matches/2026-12-21-athletic-club-vs-real-betis-215680", "/matches"), true);
  assert.equal(isCurrentFooterPage("/schedule", "/schedule"), true);
  assert.equal(isCurrentFooterPage("/about", "/privacy"), false);

  const homepageFooter = FOOTER_LINKS.filter((link) => !isCurrentFooterPage("/", link.href));
  assert.equal(homepageFooter.some((link) => link.href === "/"), false);
  const aboutFooter = FOOTER_LINKS.filter((link) => !isCurrentFooterPage("/about", link.href));
  assert.equal(aboutFooter[0]?.href, "/");
  assert.equal(aboutFooter[0]?.label, "Home");
});

test("every page footer places navigation links below the copyright", () => {
  const copyrightIndex = footerSource.indexOf("Copyright © 2026 Did Troy Play");
  const navIndex = footerSource.indexOf("<FooterNav />");
  assert.ok(copyrightIndex >= 0);
  assert.ok(navIndex > copyrightIndex);
  assert.match(innerPageSource, /<SiteFooter \/>/);
  assert.match(homeSource, /<SiteFooter \/>/);
  assert.doesNotMatch(homeSource, /<Link href="\/schedule">Schedule<\/Link>/);
});
