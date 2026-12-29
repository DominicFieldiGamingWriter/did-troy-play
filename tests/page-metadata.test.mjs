import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const metadataSource = readFileSync(new URL("../lib/page-metadata.ts", import.meta.url), "utf8");
const homeSource = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
const matchPageSource = readFileSync(new URL("../app/matches/[slug]/page.tsx", import.meta.url), "utf8");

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
