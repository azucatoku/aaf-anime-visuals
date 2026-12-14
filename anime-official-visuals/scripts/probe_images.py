"""Read public image URLs or list static HTML candidates. No cookies or file writes."""
import argparse
import hashlib
import io
import json
import re
import socket
import ipaddress
import warnings
from urllib.parse import urljoin, urlsplit, parse_qsl

import requests
from PIL import Image

MIB = 1024 * 1024
SECRET = re.compile(r"token|signature|^sig$|credential|^policy$|^key$|^expires$|auth", re.I)


def shareable(url):
    parts = urlsplit(url)
    return (parts.scheme in ("http", "https") and parts.hostname and not parts.username
            and not parts.password and not any(SECRET.search(k) for k, _ in parse_qsl(parts.query)))


def public(url):
    if not shareable(url):
        raise ValueError("private_or_temporary_url")
    u = urlsplit(url)
    for item in socket.getaddrinfo(u.hostname, u.port or 443, type=socket.SOCK_STREAM):
        if not ipaddress.ip_address(item[4][0]).is_global:
            raise ValueError("non_public_address")


def fetch(url, limit, record):
    for _ in range(6):
        public(url)
        with requests.Session() as session:
            session.trust_env = False
            with session.get(url, stream=True, timeout=(6, 15), allow_redirects=False) as r:
                record.update(status=r.status_code, final_url=r.url, mime=r.headers.get("Content-Type", "").split(";")[0])
                if r.is_redirect:
                    url = urljoin(r.url, r.headers["location"])
                    continue
                if r.status_code != 200:
                    raise ValueError("http_error")
                content = bytearray()
                for chunk in r.iter_content(65536):
                    content.extend(chunk)
                    if len(content) > limit:
                        raise ValueError("size_limit")
                record["bytes"] = len(content)
                return bytes(content)
    raise ValueError("redirect_limit")


def inspect_image(data):
    with warnings.catch_warnings():
        warnings.simplefilter("error", Image.DecompressionBombWarning)
        with Image.open(io.BytesIO(data)) as img:
            fmt, (width, height) = img.format, img.size
            if width * height > 50000000:
                raise ValueError("pixel_limit")
            img.verify()
        with Image.open(io.BytesIO(data)) as img:
            img.load()
    direction = "portrait" if height > width else "square" if height == width else "landscape"
    return dict(format=fmt, width=width, height=height, orientation=direction,
                sha256=hashlib.sha256(data).hexdigest())


def candidates(data, url):
    from bs4 import BeautifulSoup
    dom = BeautifulSoup(data, "html.parser")
    base = dom.find("base", href=True)
    base_url = urljoin(url, base["href"]) if base else url
    found = {}

    def add(value, kind, label=""):
        if not value or value.startswith(("data:", "blob:", "#")):
            return
        try:
            link = urljoin(base_url, value.strip())
        except ValueError:
            return
        if shareable(link):
            row = found.setdefault(link, dict(kind=kind, url=link, label=""))
            if label and not row["label"]:
                row["label"] = " ".join(label.split())[:120]
            if re.search(r"書影|原作|単行本|コミック|表紙|お祝い|記念イラスト|特典|ジャケット|漫画|/(?:books?|comics?|manga)/",label+" "+link,re.I):
                row["review"] = "check_source_material"

    for el in dom.select("img, picture source, a[href], [style], [background], style, meta[property='og:image'], "
                         "[data-full], [data-bg], [data-image], [data-img], [data-zoom-image], [data-src], [data-original]"):
        fig = el.find_parent("figure")
        cap = fig.find("figcaption") if fig else None
        contents = el.find("img") if el.name == "a" else None
        label = " · ".join(dict.fromkeys(v for v in (
            cap.get_text(" ", strip=True) if cap else "", el.get("alt"), el.get("title"),
            contents.get("alt") if contents else "") if v))
        for attr in ("background", "data-full", "data-bg", "data-image", "data-img", "data-zoom-image", "data-src", "data-original"):
            add(el.get(attr), attr, label)
        if el.name in ("img", "source"):
            for attr in ("src", "data-lazy-src"):
                add(el.get(attr), attr, label)
            for attr in ("srcset", "data-srcset"):
                for item in re.split(r",\s+|(?<=\d[wWxX]),", el.get(attr, "").strip()):
                    if item.strip() and not item.lstrip().lower().startswith("data:"):
                        add(item.split()[0], attr, label)
        elif el.name == "meta":
            add(el.get("content"), "preview")
        elif el.name == "a" and el.get("href"):
            link = el["href"]
            if re.match(r"^(?:https?:)?//(?:(?:www\.)?(?:twitter\.com|x\.com)/\w+/status/\d+|pic\.twitter\.com/)", link, re.I):
                add(link, "post", (el.find_parent("blockquote") or el).get_text(" ", strip=True))
            elif re.search(r"\.(?:png|webp|jpe?g|avif|gif)(?:$|[?#])", link, re.I):
                add(link, "zoom", label)
            elif re.match(r"(?:https?:)?//(?:www\.)?(?:twitter\.com|x\.com|instagram\.com)/(?!(?:share|intent|home|search|i)\b)[\w.]+/?(?:\?|$)", link, re.I):
                add(link, "profile")
        css = el.string if el.name == "style" else el.get("style", "")
        for link in re.findall(r"""url\(\s*['"]?([^)'"]+)""", css or ""):
            add(link, "css", label)
    return list(found.values())


def check(url, page=False, pattern=None):
    row = {"ok": False}
    try:
        if shareable(url):
            row["url"] = url
        data = fetch(url, (6 if page else 40) * MIB, row)
        if page:
            if "html" not in row["mime"].lower():
                raise ValueError("not_html")
            row["candidates"] = [c for c in candidates(data, row["final_url"])
                                 if not pattern or pattern.search(c["url"] + " " + c["label"] + " " + c["kind"])]
        else:
            row.update(inspect_image(data))
        row["ok"] = True
    except Exception as exc:
        row["error"] = str(exc) if type(exc) is ValueError and re.fullmatch("[a-z_]+", str(exc)) else type(exc).__name__
    return row


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--page", action="store_true", help="extract HTML candidates without fetching them")
    parser.add_argument("--match", help="filter HTML candidates by regular expression")
    parser.add_argument("urls", nargs="+")
    args = parser.parse_args()
    pattern = re.compile(args.match, re.I) if args.match else None
    passed = True
    for url in dict.fromkeys(args.urls):
        result = check(url, args.page, pattern)
        print(json.dumps(result, ensure_ascii=True), flush=True)
        passed &= result["ok"]
    raise SystemExit(0 if passed else 1)
