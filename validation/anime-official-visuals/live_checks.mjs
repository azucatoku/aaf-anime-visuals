/** Invoke runChecks(page, x) with two agent-owned Ego pages. No file writes. */
import assert from "node:assert/strict";
import {inspectPage, imageSizes} from "../../anime-official-visuals/scripts/inspect_page.mjs";

export async function runChecks(page, x) {
  const report = {};
  await page.goto("https://anime-dandadan.com/", {waitUntil:"domcontentloaded"});
  const gallery = await inspectPage(page, {match:"fv_00[567]_|profile"});
  const files = gallery.candidates.filter(c => /fv_00[567]_/.test(c.url));
  assert.equal(files.length, 12);
  assert(gallery.candidates.some(c=>c.url.endsWith("/anime_dandadan")));
  assert(!gallery.candidates.some(c=>c.url.endsWith("/share")));
  assert(files.some(c=>c.via.includes("html.srcset") && c.via.includes("dom.srcset")));
  const results = await imageSizes(page, files.map(c => c.url));
  for (const row of results) assert.deepEqual([row.width,row.height],row.url.includes("_pc.")?[2048,2896]:[1290,1825]);
  report.dandadan = results.length;
  await page.goto("https://frieren-anime.jp/special/gallery/", {waitUntil:"domcontentloaded"});
  const frieren = await inspectPage(page, {match:"第2期キービジュアル"});
  const regular = frieren.candidates.filter(c => c.label === "第2期キービジュアル");
  assert(regular.length && frieren.candidates.some(c=>c.label.includes("レヴォルテ")));
  report.frieren = regular.map(c=>c.url);
  await page.goto("https://lookback-anime.com/", {waitUntil:"domcontentloaded"});
  const lookback = await inspectPage(page, {match:"kv0[12]\\.jpg"});
  assert.equal(lookback.count,2);
  report.lookback = lookback.candidates.map(c=>c.url);
  await page.goto("https://ikoku-anime.com/", {waitUntil:"domcontentloaded"});
  const ikoku = await inspectPage(page, {match:"img_kv-[012]\\.(png|webp)"});
  assert.equal(ikoku.count,6);
  assert.equal(ikoku.candidates.filter(c=>c.via.includes("html.srcset")).length,3);
  report.ikoku = ikoku.count;
  await x.goto("https://x.com/Anime_Frieren/status/1971517603182248038", {waitUntil:"domcontentloaded"});
  await x.waitForFunction(()=>!!document.querySelector("article img[src*='twimg.com/media/']"),undefined,{timeout:8000});
  const post = await inspectPage(x);
  assert(post.lead.includes("@Anime_Frieren") && post.lead.includes("キービジュアル"));
  assert.equal(post.candidates.length,1);
  assert(post.candidates[0].url.includes("G1wPRwTaIAAnyZE"));
  report.x = post.candidates[0].url;
  return report;
}
