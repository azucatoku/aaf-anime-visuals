/** Read the current public page, never navigate or write. Use with Ego's Page. */
export async function inspectPage(page, options = {}) {
  return page.evaluate(async ({match = "", source = true, limit = 60, selector = "body"}) => {
    const filter = new RegExp(match, "i");
    const result = new Map();
    const post = /^(?:www\.)?(?:x|twitter)\.com$/i.test(location.hostname)
      && location.pathname.match(/^\/(\w+)\/status\/(\d+)/);
    const targetTime = post && document.querySelector('article a[href$="/status/' + post[2] + '"] time');
    const root = post ? targetTime?.closest("article") || document.querySelector("article") : document.querySelector(selector);
    if (!root) return {error: "wait_for_content"};
    const text = node => (node?.textContent || "").replace(/\s+/g, " ").trim().slice(0, 110);
    function add(value, via, label = "", base = document.baseURI) {
      if (!value || /^(?:data:|blob:|#)/i.test(value)) return;
      let u;
      try { u = new URL(value, base); } catch { return; }
      if (!/^https?:$/.test(u.protocol) || u.username || u.password ||
          [...u.searchParams.keys()].some(k => /token|signature|^sig$|credential|^policy$|^key$|^expires$|auth/i.test(k))) return;
      if (/^(?:www\.)?(?:x|twitter)\.com$/.test(u.hostname)) u.search = "";
      if (!filter.test([u.href, label, via].join(" "))) return;
      const item = result.get(u.href) || {url: u.href, via: []};
      if (/書影|原作|単行本|コミック|表紙|お祝い|記念イラスト|特典|ジャケット|漫画|\/(?:books?|comics?|manga)\//i.test(label+" "+u.href))
        item.review = "check_source_material";
      if (label && !item.label) item.label = label.slice(0, 110);
      if (!item.via.includes(via)) item.via.push(via);
      result.set(u.href, item);
    }
    function css(value, via, label, base) {
      for (const m of value.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) add(m[1], via, label, base);
    }
    function read(node, kind, base) {
      const list = "img,picture source,a[href],iframe[data-tweet-id],[style],[background],[data-bg],[data-src],[data-image],[data-img],[data-full],[data-original],[data-zoom-image]";
      for (const el of node.querySelectorAll(list)) {
        const tag = el.localName;
        const caption = [...new Set([text(el.closest("figure")?.querySelector("figcaption")), el.alt, el.title,
          tag === "a" ? el.querySelector("img")?.alt : ""].filter(Boolean))].join(" · ");
        const attr = k => el.getAttribute(k);
        if (tag === "a") {
          const a = attr("href");
          if (/^(?:https?:)?\/\/(?:www\.)?(?:x|twitter)\.com\/\w+\/status\/\d+|^https?:\/\/pic\.twitter\.com\//i.test(a))
            add(a, kind + ".post", text(el.closest("blockquote") || el), base);
          else if (/^(?:https?:)?\/\/(?:www\.)?(?:x|twitter|instagram)\.com\/(?!(?:share|intent|home|search|i)\b)[\w.]+\/?(?:\?|$)/i.test(a))
            add(a, kind + ".profile", text(el), base);
          else if (/\.(?:jpe?g|png|webp|avif|gif)(?:[?#]|$)/i.test(a)) add(a, kind + ".zoom", caption, base);
        }
        if (tag === "iframe" && /^\d+$/.test(attr("data-tweet-id")))
          add("https://x.com/i/status/" + attr("data-tweet-id"), "embed.post");
        if (tag === "img" || tag === "source") {
          add(attr("src"), kind + ".src", caption, base);
          if (kind === "dom") add(el.currentSrc, "dom.currentSrc", caption, base);
          for (const k of ["srcset","data-srcset"]) {
            const val = attr(k) || "";
            for (const part of val.trim().split(/,\s+|(?<=\d[wx]),/i))
              add(part.trim().split(/\s+/)[0], kind + "." + k, caption, base);
          }
        }
        for (const key of ["background","data-src","data-lazy-src","data-original","data-bg","data-image","data-img","data-full","data-zoom-image"])
          if (attr(key)) add(attr(key), kind + "." + key, caption, base);
        if (attr("style")) css(attr("style"), kind + ".style", caption, base);
      }
      for (const el of node.querySelectorAll("style")) css(el.textContent, kind + ".css", "", base);
    }
    const state = {title: document.title, html: "skipped"};
    if (post) {
      state.lead = root.innerText.slice(0, 360);
      state.timestamp = root.querySelector("time[datetime]")?.dateTime || null;
      state.expectedHandle = "@" + post[1];
      state.video = !!root.querySelector("video,[data-testid=videoPlayer]");
      for (const i of root.querySelectorAll('img[src*="pbs.twimg.com/media/"]')) {
        const quoted = i.closest('article') !== root || i.closest('[data-testid="quoteTweet"]');
        const video = i.closest('video,[data-testid=videoPlayer]') ||
          [...root.querySelectorAll("video")].some(v => v.poster === i.src);
        if (!quoted && !video) add(i.src, "lead.media", i.alt);
      }
    } else {
      read(root, "dom", document.baseURI);
      const nodes = [root, ...root.querySelectorAll("*")];
      for (const el of nodes.slice(0, 5000)) {
        for (const pseudo of [null, "::before", "::after"]) {
          const style = getComputedStyle(el, pseudo);
          if (style.backgroundImage !== "none") css(style.backgroundImage, "css" + (pseudo || ""), el.className?.toString() || "");
        }
      }
      state.cssTruncated = nodes.length > 5000;
      if (source && !location.search.match(/(?:token|signature|auth|key)=/i)) {
        try {
          const r = await fetch(location.href, {credentials:"omit", referrerPolicy:"no-referrer", signal:AbortSignal.timeout(8000)});
          state.html = r.status;
          if (r.ok && r.headers.get("content-type")?.includes("html")) {
            const markup = new TextDecoder(document.characterSet || "utf-8").decode(await r.arrayBuffer());
            const doc = new DOMParser().parseFromString(markup,"text/html");
            const base = new URL(doc.querySelector("base[href]")?.getAttribute("href") || "", r.url).href;
            const target = selector === "body" ? doc : doc.querySelector(selector);
            if (target) read(target, "html", base);
          }
        } catch (e) { state.html = e.name; }
      }
      for (const e of performance.getEntriesByType("resource"))
        if (e.initiatorType === "img" || /\.(?:jpe?g|png|webp|avif)(?:$|[?#])/i.test(e.name)) add(e.name,"resource");
    }
    return {...state, count:result.size, candidates:[...result.values()].slice(0,limit)};
  }, options);
}

/** Verify selected public images in browser memory, without saving images. */
export async function imageSizes(page, urls) {
  const out = [];
  const unique = [...new Set(urls)];
  // A slow image should not make the entire batch exceed Ego's evaluation timeout.
  for (let pos = 0; pos < unique.length; pos += 2) {
    const batch = await page.evaluate(list => Promise.all(list.map(async src => {
      let u;
      try { u = new URL(src); } catch { return {error:"invalid_url"}; }
      if (!/^https?:$/.test(u.protocol) || u.username || u.password ||
          [...u.searchParams.keys()].some(k => /token|signature|^sig$|credential|^policy$|^key$|^expires$|auth/i.test(k))) {
        return {error:"not_public"};
      }
      const i = new Image();
      i.referrerPolicy = "no-referrer";
      let timer;
      try {
        i.src = u.href;
        await Promise.race([i.decode(), new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error("timeout")), 8000);
        })]);
        return {url:src, width:i.naturalWidth, height:i.naturalHeight};
      } catch { return {url:src, error:"unverified"}; }
      finally { clearTimeout(timer); }
    })), unique.slice(pos, pos + 2));
    out.push(...batch);
  }
  return out;
}
