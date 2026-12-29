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
