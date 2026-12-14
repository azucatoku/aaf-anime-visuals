/** Read the current public page, never navigate or write. Use with Ego's Page. */
export async function inspectPage(page, options = {}) {
  return page.evaluate(async ({source = true, limit = 60}) => {
    const result = new Map();
    const post = /^(?:www\.)?(?:x|twitter)\.com$/i.test(location.hostname)
      && location.pathname.match(/^\/(\w+)\/status\/(\d+)/);
    const targetTime = post && document.querySelector('article a[href$="/status/' + post[2] + '"] time');
    // A reply can load first, so never take another article for the post.
    const root = post ? targetTime?.closest("article") : document.body;
    if (!root) return {error: "wait_for_content"};
    const text = node => (node?.textContent || "").replace(/\s+/g, " ").trim().slice(0, 110);
    function add(value, via, label = "", base = document.baseURI) {
      if (!value || /^(?:data:|blob:|#)/i.test(value)) return;
      let u;
      try { u = new URL(value, base); } catch { return; }
      if (!/^https?:$/.test(u.protocol) || u.username || u.password ||
          [...u.searchParams.keys()].some(k => /token|signature|^sig$|credential|^policy$|^key$|^expires$|auth/i.test(k))) return;
      if (/^(?:www\.)?(?:x|twitter)\.com$/.test(u.hostname)) u.search = "";
      const item = result.get(u.href) || {url: u.href, via: []};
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
    const state = {title: document.title};
    if (post) {
      state.lead = root.innerText.slice(0, 360);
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
      if (source && !location.search.match(/(?:token|signature|auth|key)=/i)) {
        try {
          const r = await fetch(location.href, {credentials:"omit", referrerPolicy:"no-referrer", signal:AbortSignal.timeout(8000)});
          if (r.ok && r.headers.get("content-type")?.includes("html")) {
            const markup = new TextDecoder(document.characterSet || "utf-8").decode(await r.arrayBuffer());
            const doc = new DOMParser().parseFromString(markup,"text/html");
            const base = new URL(doc.querySelector("base[href]")?.getAttribute("href") || "", r.url).href;
            read(doc, "html", base);
          }
        } catch { /* The page itself was read already. */ }
      }
      for (const e of performance.getEntriesByType("resource"))
        if (e.initiatorType === "img" || /\.(?:jpe?g|png|webp|avif)(?:$|[?#])/i.test(e.name)) add(e.name,"resource");
    }
    return {...state, candidates:[...result.values()].slice(0,limit)};
  }, options);
}
