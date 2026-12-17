/**
 * The single entry point. A job file says what to do, and the result is one JSON object.
 * "find" gathers poster candidates of each work into one numbered contact sheet.
 * "save" stores the numbers someone picked after looking at that sheet.
 */
import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { inspectPage } from './inspect_page.mjs'

const DATA = 'https://raw.githubusercontent.com/azucatoku/aaf-anime-data/main/'
const RUN = 60000 // Start no new work after this. The caller runs the same job again.
const STOP = 120000 // Fetch nothing new after this. What is left waits for the next run.
const LANES = 3
const PER_SHEET = 24
const SMALL = 1000 // A poster narrower than this is worth another search.
const NAMED = /ビジュアル|visual|gallery|ギャラリー/i
const POSTER = /ビジュアル|visual|poster|ポスター|(^|[^a-z])(kv|mv|fv)([^a-z]|$)/i
const BOOK = /book|comic|novel|manga|(^|[^a-z])vol[._-]?\d|書影|表紙|単行本|コミック|ノベライズ|カバー/i
const check = (ok, message) => {
  if (!ok) throw Error(message)
}
const json = (file) =>
  readFile(file, 'utf8').then(JSON.parse, (e) => {
    if (e.code === 'ENOENT') return null
    throw e
  })
// Swapped in whole, so a run that is cut off never leaves half a file.
const keep = async (file, value) => {
  const half = file + '.' + randomUUID().slice(0, 8)
  await writeFile(half, JSON.stringify(value, null, 1))
  await rename(half, file)
}
// Windows refuses these in a file name.
const plain = (title) => title.replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim()

// ---- Which work is it? The catalogue knows the original title and the official site.

const norm = (s) => (s || '').normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu, '')
export function match(title, rows) {
  const want = norm(title)
  // The list marks a split season as "1쿨", which people leave out or number differently.
  const names = (r) =>
    [r.ko?.replace(/ \d쿨$/, ''), r.original, r.series_name, ...(r.search_aliases || '').split('|')].map(norm).filter(Boolean)
  const exact = rows.filter((r) => names(r).includes(want))
  if (exact.length) return exact
  return rows.filter((r) => names(r).some((n) => n.length > 2 && (want.includes(n) || n.includes(want))))
}
export function table(text) {
  const [head, ...lines] = text.replace(/^\uFEFF/, '').trimEnd().split(/\r?\n/)
  const keys = head.split('\t')
  return lines.map((l) => Object.fromEntries(l.split('\t').map((v, i) => [keys[i], v])))
}
const pages = new Map()
async function read(path) {
  if (!pages.has(path)) {
    const r = await fetch(DATA + path, { signal: AbortSignal.timeout(15000) })
    check(r.ok, r.status === 404 ? '목록에 없습니다. quarter나 id를 확인하세요: ' + path : '작품 목록을 받지 못했습니다. 다시 실행하세요')
    pages.set(path, await r.text())
  }
  return pages.get(path)
}
// These keep records or stream the show. None is the work's own site.
export const RECORDS = /\/\/([\w-]+\.)*(wikidata|wikipedia|artmuseums|syoboi|bangumi|bgm|animationid|youtube|youtu|netflix|amazon|primevideo|disneyplus|honto)\./i
async function lookup(work, quarter) {
  let { id } = work
  if (!id) {
    check(/^\d{4}Q[1-4]$/.test(quarter || ''), 'quarter를 2025Q4처럼 쓰거나 작품마다 site를 적으세요')
    const rows = table(await read(`index/quarters/${quarter}.tsv`))
    const found = [work.title, work.title.replace(/[(（].*?[)）]/g, ''), work.original].filter(Boolean).map((t) => match(t, rows)).sort((a, b) => !a.length - !b.length || a.length - b.length)[0]
    if (found.length !== 1)
      return {
        problem: found.length
          ? '이름이 여러 작품과 맞습니다. id를 골라 적으세요'
          : '이 분기 목록에서 이름을 찾지 못했습니다. original에 일본어 원제를 적으세요. 그래도 없으면 site에 공식 사이트 주소를 적으세요',
        options: found.slice(0, 8).map((r) => ({ id: r.id, ko: r.ko, original: r.original })),
      }
    id = found[0].id
  }
  const find = async (key) => JSON.parse(await read(`index/works/${key.slice(3, 6)}.json`))[key]
  let row = await find(id)
  // Merged works keep their old number, which points to the current one.
  if (row?.redirect) row = await find((id = row.redirect))
  check(row, '없는 작품 번호입니다: ' + id)
  check(!row.excluded, '목록에서 뺀 작품입니다: ' + id)
  const site = (row.sources?.work || []).find((u) => !RECORDS.test(u))
  // A site that now belongs to a newer season shows that season's picture first.
  const series = JSON.parse(await read(`index/series/${row.series_id.slice(3, 5)}.json`))[row.series_id] || []
  const later = series.filter((x) => row.date && x.date > row.date && x.format === 'TVA').map((x) => `${x.original} ${x.date}`)
  return { id, original: row.original, aired: row.date, site, ...(later.length && { later: later.slice(0, 2) }) }
}

// What to type into a web search when the official site has no poster with the title on it.
export const queries = (original, aired) => {
  const name = original.replace(/[(（].*?[)）]/g, '').replace(/第1期/, '').trim()
  return [`${name} キービジュアル 解禁 ${aired?.slice(0, 4) || ''}`.trim(), `${name} 本ビジュアル 放送開始 公式X`]
}

// ---- Pictures. A blank page decodes, compares and draws them, so no image library is needed.

const SECRET = /token|signature|^sig$|credential|^policy$|^key$|^expires$|auth|session/i
const open = (url) => {
  const u = new URL(url)
  check(/^https?:$/.test(u.protocol) && /\.[a-z]{2,}$/i.test(u.hostname) && !u.username, '공개 주소가 아닙니다')
  check(![...u.searchParams.keys()].some((k) => SECRET.test(k)), '로그인 정보가 든 주소는 쓰지 않습니다')
  return u.href
}
// X serves a small copy unless the address asks for the original size.
export const largest = (url) => {
  const u = new URL(url)
  if (u.hostname !== 'pbs.twimg.com' || !u.pathname.startsWith('/media/')) return url
  const old = u.pathname.match(/^(.*)\.(jpg|png|webp)$/)
  if (old) u.pathname = old[1]
  u.search = new URLSearchParams({ format: old?.[2] || u.searchParams.get('format') || 'jpg', name: 'orig' })
  return u.href
}
async function bytes(url, page) {
  const r = await fetch(open(url), {
    headers: { referer: new URL(page).origin + '/', 'user-agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(10000),
  })
  check(r.ok, 'HTTP ' + r.status)
  const data = Buffer.from(await r.arrayBuffer())
  check(data.length < 30e6, '30MB를 넘습니다')
  return data
}
// Runs in the page. Reads the real pixels of every address and keeps upright ones.
const upright = (page, urls) =>
  page.evaluate(
    (list) =>
      Promise.all(
        list.map(
          (src) =>
            new Promise((done) => {
              const i = new Image()
              const end = () => done([src, i.naturalWidth, i.naturalHeight])
              setTimeout(end, 7000)
              i.onload = i.onerror = end
              i.src = src
            }),
        ),
      ).then((all) => all.filter(([, w, h]) => w >= 480 && h >= w * 0.95 && h <= w * 2.6)),
    urls,
  )
const look = (canvas, data) =>
  canvas.evaluate(async (b64) => {
    const blob = await (await fetch('data:image/any;base64,' + b64)).blob()
    const bmp = await createImageBitmap(blob)
    // One big step down skips pixels, so halve until the picture is tiny.
    let from = bmp, small
    for (let size = 512; size >= 16; size /= 2) {
      const c = new OffscreenCanvas(size, size)
      const g = c.getContext('2d')
      g.drawImage(from, 0, 0, size, size)
      if (size === 16) small = g.getImageData(0, 0, 16, 16).data
      from = c
    }
    const print = Array.from({ length: 256 }, (_, i) =>
      Math.round(small[i * 4] * 0.3 + small[i * 4 + 1] * 0.6 + small[i * 4 + 2] * 0.1),
    )
    const alpha = small.filter((_, i) => i % 4 === 3)
    return { width: bmp.width, height: bmp.height, print, clear: 1 - alpha.reduce((a, b) => a + b) / 255 / 256 }
  }, data.toString('base64'))
// Mean brightness gap of a 16 by 16 copy. Another size of one picture stays under 3, and an added
// title goes well over it.
export const differ = (a, b) => a.reduce((sum, x, i) => sum + Math.abs(x - b[i]), 0) / a.length

async function sheet(canvas, title, items, first) {
  await canvas.evaluate(() => (globalThis.pics = []))
  for (const it of items)
    await canvas.evaluate(async (b64) => {
      const bmp = await createImageBitmap(await (await fetch('data:image/any;base64,' + b64)).blob())
      const h = Math.min(430, Math.round((300 / bmp.width) * bmp.height))
      const c = new OffscreenCanvas(Math.round((h / bmp.height) * bmp.width), h)
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, h)
      globalThis.pics.push(c)
    }, it.data.toString('base64'))
  const url = await canvas.evaluate(
    ({ title, labels, first }) => {
      const per = 6, W = 310, H = 470
      const c = document.createElement('canvas')
      c.width = per * W
      c.height = Math.ceil(labels.length / per) * H + 40
      const g = c.getContext('2d')
      g.fillStyle = '#fff'
      g.fillRect(0, 0, c.width, c.height)
      g.fillStyle = '#000'
      g.font = 'bold 26px sans-serif'
      g.fillText(title, 8, 29)
      labels.forEach((label, i) => {
        const x = (i % per) * W + 5, y = Math.floor(i / per) * H + 40
        g.font = 'bold 28px sans-serif'
        g.fillText(first + i + 1, x, y + 28)
        g.font = '17px sans-serif'
        g.fillText(label, x + 42, y + 26, W - 56)
        g.drawImage(globalThis.pics[i], x, y + 36)
      })
      return c.toDataURL('image/jpeg', 0.86)
    },
    { title, first, labels: items.map((x) => `${x.width}×${x.height} ${x.from} ${x.dated || ''}`) },
  )
  return Buffer.from(url.split(',')[1], 'base64')
}

// ---- find

// News sites ask to send notifications. The prompt hands the whole space to the user and stops
// the run, so answer no before it appears.
async function quiet(page) {
  await page.cdp('Page.addScriptToEvaluateOnNewDocument', {
    source: `(() => {
      const no = () => Promise.resolve('denied')
      if (globalThis.Notification) {
        Notification.requestPermission = (f) => (f?.('denied'), no())
        Object.defineProperty(Notification, 'permission', { get: () => 'denied' })
      }
      if (globalThis.PushManager) PushManager.prototype.subscribe = () => Promise.reject(new DOMException('denied', 'NotAllowedError'))
      if (navigator.geolocation) navigator.geolocation.getCurrentPosition = (_, f) => f?.({ code: 1 })
    })()`,
  })
  return page
}

async function visit(page, url) {
  check(!/(^|\.)natalie\.mu$/.test(new URL(url).hostname), '사람 확인 창이 뜨는 사이트입니다. 다른 기사를 쓰세요')
  await page.goto(open(url), { waitUntil: 'domcontentloaded', timeout: 20000 })
  await page.waitForLoadState('load', { timeout: 7000 }).catch(() => {})
  const post = /^https?:\/\/(?:www\.)?(?:x|twitter)\.com\/\w+\/status\/(\d+)/.exec(url)?.[1]
  if (post) await page.waitForSelector(`article a[href*="/status/${post}"] time`, { timeout: 12000 }).catch(() => {})
  await page.waitForTimeout(1200)
  const found = await inspectPage(page, { limit: 250 })
  check(!found.error, '게시물이 열리지 않았습니다')
  return found
}
const links = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('a[href^="http"], a[href^="/"], a[href^="."]')].map((a) => ({
      url: a.href.split('#')[0],
      text: (a.innerText || a.querySelector('img')?.alt || '').replace(/\s+/g, ' ').trim().slice(0, 90),
    })),
  )
// A named visual comes first. Book covers share the page with it and only fill the sheet.
export const rank = (c) => {
  let name = c.url.split('/').slice(-3).join('/')
  try {
    name = decodeURIComponent(name)
  } catch {}
  const text = name + ' ' + (c.label || '')
  return POSTER.test(text) ? 0 : BOOK.test(text) ? 2 : 1
}
async function gather(page, start, follow, seen, state) {
  const rows = [], notes = [], accounts = [], posts = []
  const queue = [start].flat().filter(Boolean).map((url) => ({ url, text: '' }))
  const visited = new Set(), opened = []
  for (let at = 0; at < queue.length; at++) {
    const { url, text } = queue[at]
    if (visited.has(url) || Date.now() > state.stop) continue
    visited.add(url)
    try {
      const found = await visit(page, url)
      const here = await page.url()
      if (/\/(login|onboarding)\b|i\/flow/.test(here)) throw Error('로그인이 필요한 쪽입니다')
      const dated = await page.evaluate(() => {
        const text =
          document.querySelector('meta[property="article:published_time"]')?.content ||
          [...document.querySelectorAll('script[type="application/ld+json"]')].map((x) => /"datePublished"\s*:\s*"([^"]+)/.exec(x.textContent)?.[1]).find(Boolean) ||
          document.querySelector('article time[datetime], time[datetime]')?.dateTime
        return /^20\d\d-\d\d/.exec(text || '')?.[0]
      })
      opened.push(url)
      const pictures = []
      for (const c of found.candidates || []) {
        if (c.via.some((v) => /\.profile$/.test(v))) accounts.push(c.url)
        else if (c.via.some((v) => /post$/.test(v))) posts.push(c.url)
        else if (!/\.svg(\?|$)/i.test(c.url)) {
          const url = largest(c.url)
          if (!seen.has(url)) pictures.push({ ...c, url }), seen.add(url)
        }
      }
      const size = new Map((await upright(page, pictures.map((c) => c.url))).map(([u, w, h]) => [u, h / w]))
      for (const c of pictures)
        if (size.has(c.url)) {
          // On a site an unnamed square is a disc or a voice actor. It waits with the covers.
          const square = rank(c) === 1 && size.get(c.url) < 1.2
          rows.push({ url: c.url, page: here, heading: text || found.lead || found.title, label: c.label, dated, rank: square ? 2 : rank(c) })
        }
      if (follow && at === 0) {
        const host = new URL(here).host
        const own = (await links(page)).filter((l) => URL.canParse(l.url) && new URL(l.url).host === host)
        const named = own.filter((l) => NAMED.test(l.text) || /visual|gallery/i.test(new URL(l.url).pathname))
        const news = own.find((l) => /\/(news|topics)\/?(index\.html)?$/i.test(new URL(l.url).pathname))
        queue.push(...named.slice(0, 4), ...(news ? [{ ...news, list: true }] : []))
      } else if (queue[at].list)
        queue.push(...(await links(page)).filter((l) => NAMED.test(l.text)).slice(0, 4))
    } catch (e) {
      notes.push(url + ' : ' + String(e.message).split('\n')[0].slice(0, 120))
    }
  }
  return { rows, notes, opened, accounts: [...new Set(accounts)], posts: [...new Set(posts)] }
}
// A site links to the manga, the game and the singers too. The work's own account shares its name
// with the site address.
export function account(site, accounts) {
  const { hostname, pathname } = new URL(site)
  const longest = (name, text) => {
    let best = 0
    for (let a = 0; a < name.length; a++)
      for (let b = a + 1; b <= name.length; b++) if (text.includes(name.slice(a, b))) best = Math.max(best, b - a)
    return best > 3 ? best : 0
  }
  const handles = accounts
    .map((u) => /^https?:\/\/(?:www\.)?(?:x|twitter)\.com\/(\w+)/.exec(u)?.[1])
    .filter((h, i, all) => h && all.indexOf(h) === i)
  // A page below a broadcaster's address is named by its path, not by the broadcaster.
  const score = (h) =>
    longest(norm(h), norm(hostname.replace(/^www\./, ''))) + 2 * longest(norm(h), norm(pathname)) + (/anime|official|_pr$|info|tv/i.test(h) ? 2 : 0)
  const best = handles.sort((a, b) => score(b) - score(a))[0]
  return best && score(best) ? best : null
}
const shift = (date, months) => {
  const d = new Date(date.length > 7 ? date : date + '-01')
  d.setUTCMonth(d.getUTCMonth() + months)
  return d.toISOString().slice(0, 10)
}
// Posters come out between the announcement and the first weeks on air. Later posts are about
// single episodes. A split season is looked up by the quarter it returned in.
const begins = (quarter) => {
  const q = /^(\d{4})Q([1-4])$/.exec(quarter || '')
  return q ? `${q[1]}-${String(q[2] * 3 - 2).padStart(2, '0')}-01` : undefined
}
export function period(aired, quarter) {
  const back = begins(quarter)
  return [shift(aired, -24), shift(back > aired ? back : aired, 1)]
}
// A post number holds the time it was made.
export const posted = (url) => {
  const id = /\/status\/(\d+)/.exec(url)?.[1]
  return id && new Date(Number(BigInt(id) >> 22n) + 1288834974657).toISOString().slice(0, 7)
}
// What to show first. A poster is posted again with every announcement, and most are B2 shaped.
// Neither is a rule, so this only orders the pictures and never drops one.
const WORDS = '(キービジュアル OR ティザービジュアル OR メインビジュアル OR ビジュアル OR ポスター)'
export const likely = (group) =>
  (group.length > 1 ? 2 : 0) + (Math.abs(group[0].ratio - 1.414) < 0.05 ? 2 : group[0].ratio > 1.2 ? 1 : 0)

// The text often never says "visual", so look at every upright or square photo. One picture is
// posted many times in different sizes: group them by a small copy here, and let find() keep the
// largest.
// X allows few searches in a quarter of an hour and every screenful counts as one. So only one
// page searches at a time, slowly, and the first refusal ends it for this run.
async function photos(page, query, screens, state) {
  const turn = state.turn
  let done
  state.turn = new Promise((f) => (done = f))
  await turn
  const all = new Map()
  try {
    if (state.limited) return all
    await page.goto('https://x.com/search?f=media&q=' + encodeURIComponent(query), { waitUntil: 'domcontentloaded', timeout: 20000 })
    const any = 'a[href*="/status/"] img[src*="/media/"]'
    await page.waitForSelector(any + ', [data-testid=empty_state_header_text]', { timeout: 9000 }).catch(() => {})
    const look = () => page.evaluate((any) => (document.querySelector(any) ? 'some' : document.querySelector('[data-testid=empty_state_header_text]') ? 'none' : 'refused'), any)
    let shown = await look()
    if (shown === 'refused') {
      // Slow or refused? Only a second blank page means refused.
      await page.waitForTimeout(4000)
      await page.reload({ waitUntil: 'domcontentloaded', timeout: 20000 })
      await page.waitForSelector(any + ', [data-testid=empty_state_header_text]', { timeout: 12000 }).catch(() => {})
      shown = await look()
      if (shown === 'refused') state.limited = true
    }
    for (let n = 0, still = 0; shown === 'some' && n < screens && still < 2; n++) {
      const before = all.size
      const seen = await page.evaluate((any) => {
        const rows = [...document.querySelectorAll(any)].map((i) => [i.src, i.naturalHeight / i.naturalWidth, i.closest('a').href])
        scrollBy(0, innerHeight * 2)
        return rows
      }, any)
      for (const [src, ratio, link] of seen)
        if (ratio) all.set(largest(src), { url: largest(src), ratio, page: link.replace(/\/photo\/\d+$/, ''), dated: posted(link), heading: '' })
      still = all.size === before ? still + 1 : 0
      await page.waitForTimeout(1500)
    }
    return all
  } finally {
    setTimeout(done, 2000)
  }
}
// The first look asks for posts that name a visual. "more" looks at every photo of the period.
async function posts(page, canvas, handle, [since, until], more, state) {
  const base = `from:${handle} filter:images since:${since} until:${until}`
  const all = more ? await photos(page, base, 14, state) : await photos(page, base + ' ' + WORDS, 5, state)
  const groups = []
  const rows = [...all.values()].filter((x) => x.ratio > 0.95 && x.ratio < 2.6)
  const copies = await pool(rows, (x) => bytes(x.url.replace('name=orig', 'name=360x360'), x.page))
  for (const [n, x] of rows.entries()) {
    const print = copies[n] && (await look(canvas, copies[n])).print
    if (!print) continue
    const same = groups.find((g) => differ(g[0].print, print) < 4)
    same ? same.push({ ...x, print }) : groups.push([{ ...x, print }])
  }
  return groups.sort((a, b) => likely(b) - likely(a)).map((g) => g.map(({ print, ...x }) => x))
}
// Six at a time. A failed one leaves an empty place.
async function pool(list, work) {
  const out = [], queue = list.entries()
  const hand = async () => {
    for (const [n, x] of queue) out[n] = await work(x).catch(() => null)
  }
  await Promise.all(Array.from({ length: 6 }, hand))
  return out
}
async function find(work, input, folder, page, canvas, state) {
  const at = join(folder, 'visuals'), file = join(at, plain(work.title) + '.json')
  let old = await json(file)
  if (old && (old.title !== work.title || (input.quarter && old.quarter && input.quarter !== old.quarter)))
    return { problem: '이 작업 폴더에 이름이 같은 다른 작품이 있습니다. folder를 나누세요' }
  // A corrected id or site starts over, and so does a search that found nothing.
  if (old && (!old.items.length || (work.id && work.id !== old.id) || (work.site && work.site !== old.site))) old = null
  const extra = (work.pages || []).filter((u) => !old?.pages.includes(u))
  const goal = work.more ? 2 : 1
  const waiting = old?.x && !state.loggedOut && (old.depth < goal || (work.more && old.rest.length))
  if (old && !extra.length && !waiting) return old
  const info = old || {
    title: work.title,
    quarter: input.quarter,
    ...(work.site ? { original: work.original, site: work.site, aired: work.aired || begins(input.quarter) } : await lookup(work, input.quarter)),
  }
  if (info.problem) return info

  const seen = new Set(old?.items.map((x) => x.url))
  const got = await gather(page, old ? extra : [info.site, ...extra], !old && !!info.site, seen, state)
  const opened = extra.filter((u) => got.opened.includes(u))
  const handle = work.x || old?.x || (info.site && account(info.site, got.accounts))
  // An article may show the official post itself, which opens without signing in.
  const own = got.posts.filter((u) => handle && u.toLowerCase().includes('.com/' + handle.toLowerCase() + '/')).slice(0, 3)
  if (own.length) got.rows.push(...(await gather(page, own, false, seen, state)).rows.map((x) => ({ ...x, rank: 0 })))

  // depth is 1 after the posts that name a visual and 2 after every photo of the period.
  let depth = old?.depth || 0, rest = old?.rest || []
  if (handle && info.aired && !state.loggedOut && !state.limited && depth < goal) {
    const found = await posts(page, canvas, handle, period(info.aired, input.quarter), work.more, state).catch((e) => {
      got.notes.push('X: ' + String(e.message).slice(0, 120))
    })
    if (found && !state.limited) {
      depth = goal
      rest = [...rest, ...found]
    }
  }

  const items = []
  for (const x of old?.items || []) items.push({ ...x, data: await readFile(join(at, x.file)) })
  const add = async (rows) => {
    const files = await pool(rows, (r) => bytes(r.url, r.page))
    for (const [n, row] of rows.entries()) {
      const data = files[n], sha256 = data && createHash('sha256').update(data).digest('hex')
      if (!data || items.some((x) => x.sha256 === sha256)) continue
      const seen = await look(canvas, data).catch(() => null)
      if (!seen || seen.clear > 0.3) continue // broken, or a cut-out character
      const item = { ...row, ...seen, sha256, data, from: new URL(row.page).host.replace(/^www\./, '') }
      const same = items.findIndex((x) => differ(x.print, item.print) < 3)
      if (same < 0) items.push(item)
      else if (item.width > items[same].width) items[same] = item
    }
  }
  const of = (low, high) => got.rows.filter((r) => r.rank >= low && r.rank < high).sort((a, b) => a.rank - b.rank)
  await add(of(0, 1))
  if (depth > (old?.depth || 0) || work.more)
    for (let n = 0; rest.length && n < PER_SHEET && Date.now() < state.stop; n++) await add(rest.shift())
  await add(of(1, 2))
  if (!items.length) await add(of(2, 3)) // when there is nothing else
  if (!old && !items.length && got.notes.length)
    return { problem: '공식 사이트를 열지 못했습니다. 다시 실행해도 같으면 pages에 기사 주소를 넣으세요', notes: got.notes }

  await mkdir(join(at, 'files'), { recursive: true })
  for (const it of items) {
    it.file = 'files/' + it.sha256.slice(0, 16)
    await writeFile(join(at, it.file), it.data)
  }
  const sheets = []
  for (let n = 0; n < items.length; n += PER_SHEET) {
    const picture = join(at, plain(work.title) + (n ? '_' + (n / PER_SHEET + 1) : '') + '.jpg')
    await writeFile(picture, await sheet(canvas, work.title, items.slice(n, n + PER_SHEET), n))
    sheets.push(picture.replaceAll('\\', '/'))
  }
  const result = {
    ...info,
    sheets,
    x: handle || null,
    depth,
    rest,
    rounds: (old?.rounds || 0) + (opened.length ? 1 : 0) + (depth === 2 && old?.depth !== 2 ? 1 : 0),
    pages: [...(old?.pages || []), ...opened],
    notes: got.notes,
    items: items.map(({ data, clear, rank, ratio, ...x }) => x),
  }
  await keep(file, result)
  return result
}
// What the caller needs to choose or to go on.
function report(title, r) {
  if (r.problem) return { title, problem: r.problem, options: r.options?.length ? r.options : undefined, notes: r.notes }
  return {
    title,
    original: r.original,
    x: r.x || undefined,
    sheets: r.sheets,
    count: r.items.length,
    careful: r.later && `다음 시즌이 있습니다: ${r.later.join(', ')}. 공식 사이트의 그림이 그 시즌 것일 수 있습니다`,
    more: r.x && (r.depth < 2 || r.rest.length) ? '마음에 드는 것이 없으면 작품에 "more": true를 넣어 공식 X의 나머지 사진을 봅니다' : undefined,
    searchWords: r.rounds < 2 ? queries(r.original || title, r.aired) : undefined,
    notes: r.notes?.length ? r.notes : undefined,
  }
}

// ---- save

async function save(input, folder, canvas) {
  const photos = join(folder, 'photos')
  await mkdir(photos, { recursive: true })
  for (const [title, picks] of Object.entries(input.pick)) {
    const found = await json(join(folder, 'visuals', plain(title) + '.json'))
    check(found?.items && found.title === title, '먼저 find를 실행하세요: ' + title)
    for (const pick of [picks].flat())
      check(found.items[pick.n - 1] && typeof pick.logo === 'boolean', `${title}: {"n": 번호, "logo": 제목 로고가 보이면 true}로 쓰세요. 번호는 1~${found.items.length}`)
  }
  return alone(join(photos, '.lock'), () => write(input, folder, photos, canvas))
}
// Two runs may save into one folder, and both rewrite the same record.
async function alone(lock, work) {
  for (let tries = 0; ; tries++) {
    try {
      await mkdir(lock)
      break
    } catch (e) {
      check(e.code === 'EEXIST' && tries < 60, '다른 저장이 끝나지 않았습니다. 잠시 뒤 다시 실행하세요')
      const age = await stat(lock).then((x) => Date.now() - x.mtimeMs, () => 0)
      if (age > 120000) await rm(lock, { recursive: true, force: true })
      else await new Promise((f) => setTimeout(f, 500))
    }
  }
  try {
    return await work()
  } finally {
    await rm(lock, { recursive: true, force: true })
  }
}
async function write(input, folder, photos, canvas) {
  const log = (await json(join(photos, 'sources.json'))) || []
  const taken = new Set([...(await readdir(photos)), ...log.flatMap((r) => [r.file, r.original])]
    .filter(Boolean).map((file) => file.replace(/\.[^.]+$/, '').normalize('NFC').toLowerCase()))
  const done = [], refused = []
  for (const [title, picks] of Object.entries(input.pick)) {
    const found = await json(join(folder, 'visuals', plain(title) + '.json'))
    for (const [n, pick] of [picks].flat().entries()) {
      const it = found.items[pick.n - 1]
      if ((!pick.logo || it.width < SMALL) && found.rounds < 2 && pick.anyway !== true) {
        refused.push({
          work: title,
          reason: `${pick.logo ? '가로 ' + it.width + '픽셀로 작은' : '제목 로고가 없는'} 그림입니다. more나 pages로 두 번 더 찾으세요. 찾을 곳이 정말 없으면 "anyway": true를 넣습니다`,
          searchWords: queries(found.original || title, found.aired),
        })
        continue
      }
      const data = await readFile(join(folder, 'visuals', it.file))
      const type = data.toString('latin1', 0, 12)
      const ext = type.startsWith('GIF8') ? 'gif' : type.startsWith('\x89PNG') ? 'png' : type.includes('WEBP') ? 'webp' : type.includes('ftyp') ? 'avif' : 'jpg'
      let seq = n + 1
      const stem = plain(title)
      let name = stem + (seq === 1 ? '' : '_' + seq)
      while (taken.has(name.normalize('NFC').toLowerCase())) name = stem + '_' + ++seq
      taken.add(name.normalize('NFC').toLowerCase())
      let converted
      if (ext !== 'webp') {
        const b64 = await canvas.evaluate(async (b64) => {
          const bmp = await createImageBitmap(await (await fetch('data:image/any;base64,' + b64)).blob())
          const c = document.createElement('canvas')
          c.width = bmp.width
          c.height = bmp.height
          c.getContext('2d').drawImage(bmp, 0, 0)
          return c.toDataURL('image/webp', 0.86).split(',')[1]
        }, data.toString('base64'))
        converted = Buffer.from(b64, 'base64')
      }
      await writeFile(join(photos, name + '.' + ext), data, { flag: 'wx' })
      if (converted) await writeFile(join(photos, name + '.webp'), converted, { flag: 'wx' })
      const row = { file: name + '.webp', original: name + '.' + ext, work: title, logo: pick.logo, width: it.width, height: it.height, page: it.page, url: it.url, sha256: it.sha256, saved: new Date().toISOString().slice(0, 10) }
      log.push(row)
      await keep(join(photos, 'sources.json'), log)
      done.push({ work: title, file: join(photos, row.file).replaceAll('\\', '/'), size: `${it.width}×${it.height}`, logo: pick.logo, page: it.page })
    }
  }
  return { ok: !refused.length, saved: done, ...(refused.length && { refused }) }
}

// ---- run

export async function run(path) {
  const started = Date.now()
  const input = JSON.parse((await readFile(path, 'utf8')).replace(/^\uFEFF/, ''))
  check(['find', 'save'].includes(input.do), 'do는 find 또는 save입니다')
  check(input.do === 'save' ? input.pick : Array.isArray(input.works), input.do === 'save' ? 'pick에 고른 번호를 적으세요' : 'works에 작품 목록을 적으세요')
  const folder = resolve(dirname(path), input.folder || '.')
  // Runs share one process, so its number would put two of them in one space.
  const task = await globalThis.taskSpace('a.a.f visuals ' + randomUUID().slice(0, 8))
  try {
    const blank = async () => {
      const p = await task.newPage()
      await p.goto('about:blank')
      return p
    }
    if (input.do === 'save') return await save(input, folder, await blank())
    const works = input.works.map((w) => (typeof w === 'string' ? { title: w } : w))
    check(works.every((w) => w.title), '작품마다 title이 필요합니다')
    check(new Set(works.map((w) => plain(w.title))).size === works.length, 'works에 같은 title이 두 번 있습니다')
    const results = [], remaining = [], state = { turn: Promise.resolve(), stop: started + STOP }
    const queue = works.entries()
    if (input.x !== false) {
      const page = await task.newPage()
      await page.goto('https://x.com/home', { waitUntil: 'domcontentloaded', timeout: 20000 }).catch(() => {})
      await page.waitForFunction(() => document.querySelector('[data-testid=primaryColumn]') || location.pathname !== '/home', undefined, { timeout: 9000 }).catch(() => {})
      // A slow page is not a signed-out one. Only the move to the sign-in page is.
      state.loggedOut = !/^\/home/.test(new URL(await page.url()).pathname)
      await page.close()
    } else state.loggedOut = true
    const lane = async () => {
      const page = await quiet(await task.newPage()), canvas = await blank()
      for (const [n, w] of queue) {
        if (Date.now() - started > RUN) {
          remaining.push(w.title)
          continue
        }
        const r = await find(w, input, folder, page, canvas, state).catch((e) => ({
          title: w.title,
          problem: String(e.message).slice(0, 200),
        }))
        results[n] = report(w.title, r)
      }
    }
    await Promise.all(Array.from({ length: Math.min(LANES, works.length) }, lane))
    return {
      ok: true,
      results: results.filter(Boolean),
      ...(state.limited && { x: 'X가 검색을 잠시 막았습니다. 15분쯤 뒤에 같은 명령을 다시 실행하면 남은 작품만 찾습니다' }),
      ...(state.loggedOut && input.x !== false && { x: 'Ego에서 X에 로그인하지 않아 공식 게시물을 찾지 못했습니다. 로그인하면 더 큰 포스터가 나옵니다' }),
      ...(remaining.length && { remaining, next: '같은 명령을 다시 실행하세요. 끝난 작품은 건너뜁니다' }),
    }
  } finally {
    await task.finish({ keep: [] }).catch(() => {})
  }
}
export const visuals = (path) =>
  run(path).then(
    (r) => console.log(JSON.stringify(r, null, 1)),
    (e) => console.log(JSON.stringify({ ok: false, message: e.message })),
  )
