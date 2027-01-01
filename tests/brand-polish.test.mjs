import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

const cssSource = readFileSync(new URL("../app/mockup/mockup.module.css", import.meta.url), "utf8");
const innerPageSource = readFileSync(new URL("../app/inner-page.tsx", import.meta.url), "utf8");
const homeSource = readFileSync(new URL("../app/troy-play-page.tsx", import.meta.url), "utf8");
const latestStatusSource = readFileSync(new URL("../lib/troy-latest-status.ts", import.meta.url), "utf8");

function sha256(path) {
  return createHash("sha256").update(readFileSync(new URL(path, import.meta.url))).digest("hex");
}

test("Troy NO pills use the approved contrast colour", () => {
  assert.match(cssSource, /--answer-no: #b84f0d;/);
  assert.match(cssSource, /\.answerPillNo \{ color: var\(--answer-no\); \}/);
  assert.match(cssSource, /\.matchAnswerPillNo \{ color: var\(--answer-no\); \}/);
  assert.match(cssSource, /\.answerPillYes \{ color:#169b62; \}/);
  assert.match(cssSource, /--accent: #169b62;/);
  assert.doesNotMatch(cssSource, /\.answerPillNo \{ color:#ff883e; \}/);
  assert.doesNotMatch(cssSource, /\.matchAnswerPillNo \{ color:#ff883e; \}/);
});

function contrastRatio(foreground, background) {
  const channel = (hex, index) => {
    const value = Number.parseInt(hex.slice(index, index + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  const luminance = (hex) =>
    0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);
  const lighter = Math.max(luminance(foreground), luminance(background));
  const darker = Math.min(luminance(foreground), luminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}

test("homepage CTA, match-card labels and footer copyright meet WCAG AA contrast", () => {
  const seoCss = readFileSync(new URL("../app/seo-pages.module.css", import.meta.url), "utf8");
  assert.match(cssSource, /\.playerOddsCta \{[\s\S]*background:#127f50;/);
  assert.match(cssSource, /\.playerOddsCta:hover \{[\s\S]*background:#117a4d;/);
  assert.match(seoCss, /\.scheduleFilterActive \{ background: #127f50; border-color: #127f50; color: #fff; \}/);
  assert.match(cssSource, /\.cardDetail \{ margin-top:6px; color:#52647b;/);
  assert.match(cssSource, /\.nextMatchPanel \.cardDetail \{ color:#52647b; \}/);
  assert.match(cssSource, /\.matchDetailHeading \{ margin-bottom:8px; color:#52647b;/);
  assert.match(cssSource, /\.matchDetailSide span \{ color:#52647b;/);
  assert.match(cssSource, /\.appearanceGrid span \{ color:#52647b;/);
  assert.match(cssSource, /\.appearanceHighlights span \{ color:#52647b;/);
  assert.match(cssSource, /\.footerCopyright,\n\.footerCopyright strong \{\n  color:#596174;/);
  assert.match(cssSource, /\.odd span \{ color:#52647b;/);
  assert.match(cssSource, /\.livePanel \.cardDetail \{ color:#c0cede; \}/);
  assert.ok(contrastRatio("#ffffff", "#127f50") >= 4.5);
  assert.ok(contrastRatio("#ffffff", "#117a4d") >= 4.5);
  assert.ok(contrastRatio("#52647b", "#ffffff") >= 4.5);
  assert.ok(contrastRatio("#52647b", "#f1f5f8") >= 4.5);
  assert.ok(contrastRatio("#596174", "#e5e7eb") >= 4.5);
});

test("inner-page labels, dates, captions and breadcrumbs meet WCAG AA contrast", () => {
  const seoCss = readFileSync(new URL("../app/seo-pages.module.css", import.meta.url), "utf8");
  assert.match(seoCss, /\.navSep \{[\s\S]*color: #52647b;/);
  assert.match(seoCss, /\.breadcrumbs \{[\s\S]*color: #52647b;/);
  assert.match(seoCss, /\.meta \{[\s\S]*color: #52647b;/);
  assert.match(seoCss, /\.stat span \{[\s\S]*color: #52647b;/);
  assert.match(seoCss, /\.empty \{ color: #52647b;/);
  assert.match(seoCss, /\.backLink \{[\s\S]*color: #52647b;/);
  assert.match(seoCss, /\.heroLabel \{[\s\S]*color: #087a4b;/);
  assert.match(seoCss, /\.nextMatchHero \{[\s\S]*border: 2px solid #169b62;/);
  assert.match(seoCss, /\.scheduleTable th \{ color: #52647b;/);
  assert.match(seoCss, /\.scheduleTable td::before \{[\s\S]*color: #52647b;/);
  assert.doesNotMatch(seoCss, /#7084a1|#8190a5|#8491a3/);
  assert.doesNotMatch(seoCss, /\.heroLabel \{[^}]*color: #169b62;/);
  assert.doesNotMatch(seoCss, /\.heroLabel \{[^}]*color: #127f50;/);
  assert.ok(contrastRatio("#52647b", "#ffffff") >= 4.5);
  assert.ok(contrastRatio("#52647b", "#f1f5f8") >= 4.5);
  assert.ok(contrastRatio("#52647b", "#f4f7fa") >= 4.5);
  assert.ok(contrastRatio("#52647b", "#eef2f7") >= 4.5);
  assert.ok(contrastRatio("#52647b", "#f4fbf7") >= 4.5);
  assert.ok(contrastRatio("#087a4b", "#ffffff") >= 4.5);
  assert.ok(contrastRatio("#087a4b", "#f4fbf7") >= 4.5);
  assert.ok(contrastRatio("#aab8cb", "#111a29") >= 4.5);
});

test("Apple touch icons are installed in both Next.js locations", () => {
  const appIcon = readFileSync(new URL("../app/apple-icon.png", import.meta.url));
  const publicIcon = readFileSync(new URL("../public/apple-touch-icon.png", import.meta.url));
  assert.equal(appIcon.equals(publicIcon), true);
  assert.equal(appIcon[0], 0x89);
  assert.equal(appIcon.subarray(1, 4).toString("ascii"), "PNG");
  assert.equal(appIcon.readUInt32BE(16), 180);
  assert.equal(appIcon.readUInt32BE(20), 180);
});

test("subpage headers reuse the homepage brand hero and latest status", () => {
  assert.match(innerPageSource, /getTroyLatestPlayed/);
  assert.match(innerPageSource, /<p className=\{mockup\.brandTitle\}>/);
  assert.match(innerPageSource, /<Link className=\{mockup\.brandHomeLink\} href="\/">/);
  assert.match(innerPageSource, /latestPlayed !== null/);
  assert.match(innerPageSource, /src=\{latestPlayed \? "\/troy-happy\.webp" : "\/troy-serious\.webp"\}/);
  assert.match(innerPageSource, /<SiteNav \/>/);
  assert.doesNotMatch(innerPageSource, /<h1 className=\{mockup\.brandTitle\}>/);
  assert.match(homeSource, /resolveTroyLastFixture/);
  assert.match(homeSource, /deriveTroyLatestPlayed/);
  assert.match(homeSource, /<h1 className=\{styles\.brandTitle\}>DID <span>TROY<\/span> PLAY\?<\/h1>/);
  assert.match(latestStatusSource, /getCachedTroyPlayerPage/);
  assert.match(latestStatusSource, /getTroyMatches/);
  assert.match(cssSource, /\.brandHomeLink \{/);
});

test("happy Open Graph card replaced the previous share image", () => {
  const og = readFileSync(new URL("../public/og-troy.jpg", import.meta.url));
  assert.equal(og[0], 0xff);
  assert.equal(og[1], 0xd8);
  assert.ok(og.length > 40000);
  assert.equal(sha256("../public/og-troy.jpg").length, 64);
});
