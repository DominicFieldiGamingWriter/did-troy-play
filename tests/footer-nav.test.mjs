import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FOOTER_LINKS, footerNavLinks, isCurrentFooterPage } from "../lib/footer-nav.ts";

const footerSource = readFileSync(new URL("../app/site-footer.tsx", import.meta.url), "utf8");
const footerNavSource = readFileSync(new URL("../app/footer-nav.tsx", import.meta.url), "utf8");
const innerPageSource = readFileSync(new URL("../app/inner-page.tsx", import.meta.url), "utf8");
const homeSource = readFileSync(new URL("../app/troy-play-page.tsx", import.meta.url), "utf8");
const navSource = readFileSync(new URL("../app/site-nav.tsx", import.meta.url), "utf8");
const notFoundSource = readFileSync(new URL("../app/not-found.tsx", import.meta.url), "utf8");

test("footer links match the site routes and omit the current page", () => {
  assert.deepEqual(
    FOOTER_LINKS.map((link) => [link.href, link.label]),
    [
      ["/", "Home"],
      ["/matches", "Matches"],
      ["/schedule", "Schedule"],
      ["/stats", "Season"],
      ["/ireland", "Ireland"],
      ["/faq", "FAQ"],
      ["/about", "About"],
      ["/privacy", "Privacy"]
    ]
  );
  for (const link of FOOTER_LINKS) {
    if (link.href === "/") continue;
    assert.match(navSource, new RegExp(`href: "${link.href}", label: "${link.label}"`));
  }
  assert.doesNotMatch(navSource, /href: "\/", label: "Home"/);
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
  assert.equal(isCurrentFooterPage("/ireland", "/"), false);
  assert.equal(isCurrentFooterPage("/faq", "/"), false);
  assert.equal(isCurrentFooterPage("/ireland", "/ireland"), true);
  assert.equal(isCurrentFooterPage("/matches", "/matches"), true);
  assert.equal(isCurrentFooterPage("/matches/", "/matches"), true);
  assert.equal(isCurrentFooterPage("/matches", "/matches/"), true);
  assert.equal(isCurrentFooterPage("/matches/2026-12-21-athletic-club-vs-real-betis-215680", "/matches"), false);
  assert.equal(isCurrentFooterPage("/matches/2026-12-21-athletic-club-vs-real-betis-215680/", "/matches"), false);
  assert.equal(isCurrentFooterPage("/schedule", "/schedule"), true);
  assert.equal(isCurrentFooterPage("/about", "/privacy"), false);

  const homepageFooter = footerNavLinks("/");
  assert.equal(homepageFooter[0]?.href, "/");
  assert.equal(homepageFooter[0]?.label, "Home");
  assert.equal(homepageFooter.some((link) => link.href === "/"), true);

  const aboutFooter = footerNavLinks("/about");
  assert.equal(aboutFooter[0]?.href, "/");
  assert.equal(aboutFooter[0]?.label, "Home");
  assert.equal(aboutFooter.some((link) => link.href === "/about"), false);

  const matchesFooter = footerNavLinks("/matches");
  assert.equal(matchesFooter.some((link) => link.href === "/"), true);
  assert.equal(matchesFooter.some((link) => link.href === "/matches"), false);

  const matchDetailFooter = footerNavLinks("/matches/2026-12-21-athletic-club-vs-real-betis-215680");
  assert.equal(matchDetailFooter.some((link) => link.href === "/"), true);
  assert.equal(matchDetailFooter.some((link) => link.href === "/matches"), true);

  const trailingSlashMatchesFooter = footerNavLinks("/matches/");
  assert.equal(trailingSlashMatchesFooter.some((link) => link.href === "/matches"), false);

  const notFoundFooter = footerNavLinks("/this-page-does-not-exist");
  assert.equal(notFoundFooter[0]?.href, "/");
  assert.equal(notFoundFooter.some((link) => link.href === "/"), true);
  assert.equal(notFoundFooter.some((link) => link.href === "/matches"), true);

  const statsFooter = footerNavLinks("/stats");
  assert.equal(statsFooter.some((link) => link.href === "/"), true);
  assert.equal(statsFooter.some((link) => link.href === "/stats"), false);

  const irelandFooter = footerNavLinks("/ireland");
  assert.equal(irelandFooter.some((link) => link.href === "/"), true);
  assert.equal(irelandFooter.some((link) => link.href === "/ireland"), false);

  assert.match(footerNavSource, /window\.scrollTo\(\{ top: 0, left: 0 \}\)/);
});

test("every page footer places navigation links below the copyright", () => {
  const copyrightIndex = footerSource.indexOf("Copyright © {year} Did Troy Play");
  const navIndex = footerSource.indexOf("<FooterNav />");
  assert.ok(copyrightIndex >= 0);
  assert.ok(navIndex > copyrightIndex);
  assert.match(innerPageSource, /<SiteFooter \/>/);
  assert.match(homeSource, /<SiteFooter \/>/);
  assert.doesNotMatch(homeSource, /<Link href="\/schedule">Schedule<\/Link>/);
});

test("the 404 page uses the branded header and the shared site footer", () => {
  assert.match(notFoundSource, /InnerPage/);
  assert.match(notFoundSource, /Page not found/);
  assert.match(notFoundSource, /href="\/"/);
  assert.match(notFoundSource, /homepage/);
  assert.doesNotMatch(notFoundSource, /href: "\/", label: "Home"/);
  assert.match(innerPageSource, /<SiteNav \/>/);
  assert.doesNotMatch(navSource, /href: "\/", label: "Home"/);
});

test("footer Facebook icon and label link to the Troy page in a new tab", () => {
  assert.match(footerSource, /https:\/\/www\.facebook\.com\/profile\.php\?id=61597990121229/);
  assert.match(footerSource, /aria-label="Follow Did Troy Play on Facebook"/);
  assert.equal((footerSource.match(/target="_blank"/g) ?? []).length, 2);
  assert.equal((footerSource.match(/rel="noopener noreferrer"/g) ?? []).length, 2);
  assert.match(footerSource, /className=\{styles\.footerFacebookIcon\}/);
  assert.match(footerSource, /className=\{styles\.footerFacebookText\}/);
  assert.match(footerSource, /\{t\("followFacebook"\)\}/);
  assert.match(footerSource, /new Date\(\)\.getFullYear\(\)/);
  assert.doesNotMatch(footerSource, /Copyright © 2026 Did Troy Play/);
  assert.doesNotMatch(footerSource, /<span className=\{styles\.footerFacebookIcon\}/);
  assert.doesNotMatch(footerSource, /<span className=\{styles\.footerFacebookText\}/);
  assert.match(innerPageSource, /<SiteFooter \/>/);
  assert.match(homeSource, /<SiteFooter \/>/);
  assert.match(notFoundSource, /InnerPage/);
});
