// Everything here runs without a browser or a network.
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { JSDOM } from 'jsdom'
import { guide } from '../tools/build_guide.mjs'
import { inspectPage } from '../skills/anime-official-visuals/scripts/inspect_page.mjs'
import { account, differ, largest, likely, match, period, posted, queries, rank, RECORDS, run, table } from '../skills/anime-official-visuals/scripts/visuals.mjs'

// The inspector runs inside a page, so lend it the globals of a fake one.
async function inspect(html, url, options) {
  const { window } = new JSDOM(html, { url, pretendToBeVisual: true })
  const names = ['document', 'location', 'getComputedStyle', 'performance', 'DOMParser']
  const before = names.map((k) => Object.getOwnPropertyDescriptor(globalThis, k))
  names.forEach((k) => Object.defineProperty(globalThis, k, { value: window[k], configurable: true, writable: true }))
  const style = window.getComputedStyle.bind(window)
  globalThis.performance = { getEntriesByType: () => [] }
  globalThis.getComputedStyle = (el, pseudo) => (pseudo ? { backgroundImage: 'none' } : style(el))
  for (const el of window.document.querySelectorAll('article')) el.innerText = el.textContent
  try {
    return await inspectPage({ evaluate: (fn, arg) => fn(arg) }, { source: false, ...options })
  } finally {
    names.forEach((k, i) => (before[i] ? Object.defineProperty(globalThis, k, before[i]) : delete globalThis[k]))
  }
}

const rows = table(
  '﻿status\tformat\tid\tko\toriginal\tseries_name\tsearch_aliases\r\n' +
    'new\tTVA\tAN-1\t\t百姓貴族 3rd Season\t百姓貴族\t\r\n' +
    'new\tTVA\tAN-2\t나의 히어로 아카데미아 FINAL SEASON\t僕のヒーローアカデミア FINAL SEASON\t나의 히어로 아카데미아\t나히아 | MHA\r\n' +
    'new\tTVA\tAN-3\t비질랜티 -나의 히어로 아카데미아 ILLEGALS-\tヴィジランテ\t비질랜티\t\r\n',
)
const ids = (title) => match(title, rows).map((r) => r.id)

test('names ignore spacing, marks and letter case', () => {
  assert.deepEqual(ids('나의히어로 아카데미아 final season'), ['AN-2'])
  assert.deepEqual(ids('mha'), ['AN-2'])
  assert.deepEqual(ids('百姓貴族'), ['AN-1'])
})
test('an exact name wins over a longer title that contains it', () => {
  assert.deepEqual(ids('나의 히어로 아카데미아'), ['AN-2'])
})
test('a split season is found whatever its number', () => {
  const split = [{ id: 'AN-4', ko: '우마무스메 신데렐라 그레이 1쿨', original: 'ウマ娘 シンデレラグレイ' }]
  assert.equal(match('우마무스메 신데렐라 그레이', split).length, 1)
})
test("the work's own X account is told from the others on its site", () => {
  const pick = (site, ...names) => account(site, names.map((n) => 'https://x.com/' + n))
  assert.equal(pick('https://fireforce-anime.jp/', 'tmr15', 'SSTPofficial', 'FIREFORCE_PR'), 'FIREFORCE_PR')
  assert.equal(pick('https://frieren-anime.jp/', 'Anime_Frieren', 'FRIEREN_PR').toLowerCase().includes('frieren'), true)
  assert.equal(pick('https://wata-tabe.com/', 'wttb_tv'), 'wttb_tv')
  assert.equal(pick('https://fireforce-anime.jp/', 'tmr15'), null)
  assert.equal(pick('https://www.tv-tokyo.co.jp/anime/kingyo/', 'tvtokyo_info', 'kingyo_anime'), 'kingyo_anime')
  assert.equal(pick('https://a.example/'), null)
})
test('a record or a stream is not the official site', () => {
  for (const u of ['https://mediaarts-db.artmuseums.go.jp/id/C1', 'https://www.youtube.com/@a', 'https://www.netflix.com/title/1', 'https://www.wikidata.org/wiki/Q1']) assert.match(u, RECORDS)
  for (const u of ['https://sanda.red/', 'https://s.mxtv.jp/anime/a/', 'https://www.aniplex.co.jp/lineup/a/']) assert.doesNotMatch(u, RECORDS)
})
test('posts are read from two years before the premiere to a month after', () => {
  assert.deepEqual(period('2025-10-04', '2025Q4'), ['2023-10-04', '2025-11-04'])
  assert.deepEqual(period('2025-04-06', '2025Q4'), ['2023-04-06', '2025-11-01'])
  assert.deepEqual(period('2026-01', undefined), ['2024-01-01', '2026-02-01'])
})
test('a post number tells its month', () => {
  assert.equal(posted('https://x.com/ikoku_anime/status/1995810186498637960/photo/1'), '2025-12')
})
test('repetition and shape only order the pictures', () => {
  const g = (ratio, n = 1) => Array.from({ length: n }, () => ({ ratio }))
  const order = [g(1), g(1.33), g(1.414), g(1, 3), g(1.414, 2)].sort((a, b) => likely(b) - likely(a))
  assert.deepEqual(order.map((x) => [x[0].ratio, x.length]), [[1.414, 2], [1.414, 1], [1, 3], [1.33, 1], [1, 1]])
})
test('search words drop what a headline would not say', () => {
  assert.equal(queries('Fate/strange Fake(TVシリーズ)', '2026-01-03')[0], 'Fate/strange Fake キービジュアル 解禁 2026')
})
test('an unknown name matches nothing', () => {
  assert.deepEqual(ids('없는 작품'), [])
})

test('visuals come first and book covers are told apart', () => {
  const at = (url, label) => rank({ url: 'https://a.example/' + url, label })
  assert.equal(at('img/top/visual2.webp'), 0)
  assert.equal(at('img/kv_pc.png'), 0)
  assert.equal(at('img/01.jpg', '第2弾キービジュアル'), 0)
  assert.equal(at('uploads/book_vol3.jpg'), 2)
  assert.equal(at('uploads/%E6%9B%B8%E5%BD%B1%EF%BC%91.jpg'), 2)
  assert.equal(at('uploads/p1.jpg'), 1)
})
test('X pictures are asked for in their original size', () => {
  assert.equal(largest('https://pbs.twimg.com/media/Abc?format=jpg&name=small'), 'https://pbs.twimg.com/media/Abc?format=jpg&name=orig')
  assert.equal(largest('https://pbs.twimg.com/media/Abc.png'), 'https://pbs.twimg.com/media/Abc?format=png&name=orig')
  assert.equal(largest('https://a.example/x.jpg?name=small'), 'https://a.example/x.jpg?name=small')
})
test('fingerprints give the mean gap', () => assert.equal(differ([10, 20], [14, 20]), 2))

test('a gallery gives every real file once, with its caption', async () => {
  const r = await inspect(
    `<base href="/assets/"><figure><picture><source srcset="b.webp 1x, c.webp 2x"><img src="a.png" alt="KV"></picture>
     <figcaption>第2期キービジュアル</figcaption></figure><a href="b.webp">zoom</a><div data-full="big.avif"></div>`,
    'https://example.org/gallery/',
  )
  assert.deepEqual(
    r.candidates.map((c) => c.url.split('/').pop()).sort(),
    ['a.png', 'b.webp', 'big.avif', 'c.webp'],
  )
  assert.ok(r.candidates.find((c) => c.url.endsWith('a.png')).label.startsWith('第2期キービジュアル'))
})
test('signed links are left out', async () => {
  const r = await inspect('<img src="/a.jpg?Signature=x"><img src="/b.jpg">', 'https://example.org/')
  assert.deepEqual(r.candidates.map((c) => c.url), ['https://example.org/b.jpg'])
})
test('an X post gives its own photos, not those of a reply', async () => {
  const post = (id, media) =>
    `<article><a href="/official/status/${id}"><time datetime="2025-01-01T00:00:00Z"></time></a><img src="https://pbs.twimg.com/media/${media}?format=jpg"></article>`
  const r = await inspect(post(1, 'Mine') + post(2, 'Reply'), 'https://x.com/official/status/1')
  assert.deepEqual(r.candidates.map((c) => c.url), ['https://pbs.twimg.com/media/Mine?format=jpg'])
})

test('AI.md is built from the skill', () => {
  assert.equal(readFileSync(new URL('../AI.md', import.meta.url), 'utf8').replaceAll('\r\n', '\n'), guide())
})

test('the 2026Q3 example links only upright pictures of listed works', () => {
  const rows = (name) => {
    const text = readFileSync(new URL('../examples/2026Q3/' + name, import.meta.url), 'utf8').replace(/^\uFEFF/, '')
    const cells = [...text.matchAll(/("(?:[^"]|"")*"|[^,\r\n]*)(,|\r?\n|$)/g)]
    const all = [[]]
    for (const [, value, end] of cells) {
      all.at(-1).push(value.replace(/^"|"$/g, ''))
      if (end !== ',') all.push([])
    }
    const [head, ...body] = all.filter((r) => r.length > 1)
    return body.map((r) => Object.fromEntries(head.map((k, i) => [k, r[i]])))
  }
  const works = new Set(rows('works.csv').map((w) => w.aaf_id)), images = rows('images.csv')
  assert.equal(works.size, 86)
  assert.equal(images.length, 196)
  for (const x of images) {
    assert.ok(works.has(x.aaf_id))
    assert.ok(Number(x['세로px']) > Number(x['가로px']))
    assert.equal(new URL(x['이미지 직접 링크']).protocol, 'https:')
  }
})

// Saving only needs a page that turns a picture into WebP, so a stand-in will do.
globalThis.taskSpace = async () => ({
  newPage: async () => ({ goto: async () => {}, evaluate: async () => 'AAAA', cdp: async () => {}, close: async () => {} }),
  finish: async () => {},
})
function folder(...titles) {
  const at = mkdtempSync(join(tmpdir(), 'aaf-visuals-'))
  mkdirSync(join(at, 'visuals', 'files'), { recursive: true })
  for (const [n, title] of titles.entries()) {
    writeFileSync(join(at, 'visuals', 'files', String(n)), 'picture ' + n)
    const item = { file: 'files/' + n, width: 1200, height: 1700, page: 'https://a.example/', url: 'https://a.example/' + n, sha256: String(n) }
    writeFileSync(
      join(at, 'visuals', title + '.json'),
      JSON.stringify({ title, quarter: '2025Q4', rounds: 0, items: [item, { ...item, width: 640 }] }),
    )
  }
  const job = (name, value) => (writeFileSync(join(at, name), JSON.stringify(value)), run(join(at, name)))
  const log = () => JSON.parse(readFileSync(join(at, 'photos', 'sources.json'), 'utf8')).map((x) => x.file).sort()
  return { at, job, log }
}
test('two saves at once both keep their record', async () => {
  const { job, log } = folder('가', '나')
  await Promise.all(['가', '나'].map((t) => job(t + '.json', { do: 'save', pick: { [t]: { n: 1, logo: true } } })))
  assert.deepEqual(log(), ['가.webp', '나.webp'])
})
test('a new pick preserves prior photos and their provenance', async () => {
  const { at, job, log } = folder('가')
  const save = () => job('save.json', { do: 'save', pick: { 가: { n: 1, logo: true } } })
  await save()
  const target = join(at, 'photos', '가.webp')
  writeFileSync(target, 'edited')
  writeFileSync(join(at, 'visuals', 'files', '0'), 'GIF89a')
  await save()
  assert.equal(readFileSync(target, 'utf8'), 'edited')
  assert.equal(readFileSync(join(at, 'photos', '가.jpg'), 'utf8'), 'picture 0')
  assert.equal(readFileSync(join(at, 'photos', '가_2.gif'), 'utf8'), 'GIF89a')
  assert.deepEqual(log(), ['가.webp', '가_2.webp'])
})
test('a second picture never takes the name of a sequel', async () => {
  const { job, log } = folder('스킬', '스킬 2')
  await job('a.json', { do: 'save', pick: { 스킬: [{ n: 1, logo: true }, { n: 1, logo: true }], '스킬 2': { n: 1, logo: true } } })
  assert.deepEqual(log(), ['스킬 2.webp', '스킬.webp', '스킬_2.webp'])
})
test('one wrong number saves nothing', async () => {
  const { at, job } = folder('가', '나')
  await assert.rejects(job('a.json', { do: 'save', pick: { 가: { n: 1, logo: true }, 나: { n: 9, logo: true } } }), /번호는 1~2/)
  assert.deepEqual(readdirSync(join(at, 'photos')), [])
})
test('a small or untitled picture is sent back before two more looks', async () => {
  const { job } = folder('가', '나')
  const r = await job('a.json', { do: 'save', pick: { 가: { n: 2, logo: true }, 나: { n: 1, logo: false } } })
  assert.equal(r.ok, false)
  assert.deepEqual(r.refused.map((x) => x.work), ['가', '나'])
})
test('another work of the same name is not mixed in', async () => {
  const { job } = folder('가')
  const r = await job('a.json', { do: 'find', x: false, quarter: '2026Q1', works: ['가'] })
  assert.match(r.results[0].problem, /이름이 같은 다른 작품/)
})
test('a job written by PowerShell may start with a mark', async () => {
  const { at } = folder('가')
  writeFileSync(join(at, 'b.json'), '\uFEFF' + JSON.stringify({ do: 'save', pick: { 가: { n: 1, logo: true } } }))
  assert.equal((await run(join(at, 'b.json'))).ok, true)
})
