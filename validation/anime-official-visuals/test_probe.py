"""Offline acceptance tests, run with python -B validation/anime-official-visuals/test_probe.py."""
import io
from pathlib import Path
import sys
import unittest
from unittest.mock import patch
from PIL import Image
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "anime-official-visuals" / "scripts"))
import probe_images as probe


class ProbeTests(unittest.TestCase):
    def test_modal(self):
        rows = probe.candidates('<a data-img="../full.png"><img src="preview.jpg"></a>', "https://example.org/gallery/")
        self.assertEqual(rows[0]["url"], "https://example.org/full.png")
        self.assertEqual(rows[0]["kind"], "data-img")

    def test_legacy(self):
        html = """<meta charset="Shift_JIS"><a name="top" style="background:url(mv.jpg)"></a>
        <a href="large.jpg"><img alt="ポスタービジュアル" src="small.jpg"></a>"""
        rows = probe.candidates(html.encode("shift_jis"), "https://example.org/old/")
        self.assertEqual([r["kind"] for r in rows], ["css","zoom","src"])
        self.assertEqual(rows[-1]["label"], "ポスタービジュアル")

    def test_gallery(self):
        html = """<base href="/assets/"><figure><picture>
        <source srcset="b.webp 1x, c.webp 2x"><img src="a.png" alt="KV">
        </picture><figcaption>第2期キービジュアル</figcaption></figure>
        <a href="b.webp">zoom</a><div data-full="big.avif"></div>
        <style>.poster:before{background:url('../key.jpg')}</style>"""
        found = probe.candidates(html, "https://example.org/gallery/")
        self.assertEqual({r["url"] for r in found}, {"https://example.org/assets/" + x
                         for x in ["a.png", "b.webp", "c.webp", "big.avif"]} | {"https://example.org/key.jpg"})
        self.assertEqual(len(found), 5)
        self.assertTrue(all(row["label"].startswith("第2期キービジュアル") for row in found if row["kind"] in ("srcset", "src")))

    def test_mixed_announcement(self):
        html = """<meta charset="UTF-8"><figure><figcaption>TVアニメ化決定</figcaption>
        <a href="large.jpg"><img alt="原作コミック表紙" src="cover.png"></a></figure>
        <img src="kv.jpg" alt="TVアニメ キービジュアル"><img src="bonus.jpg" alt="お祝いイラスト">"""
        records = probe.candidates(html.encode(), "https://example.org/news/")
        self.assertEqual([bool(r.get("review")) for r in records], [True, True, False, True])
        self.assertIn("表紙", records[0]["label"])

    def test_orientation(self):
        for w,h,direction in [(20,40,"portrait"),(40,20,"landscape"),(40,40,"square")]:
            buf = io.BytesIO()
            Image.new("RGB",(w,h)).save(buf,"PNG")
            self.assertEqual(probe.inspect_image(buf.getvalue())["orientation"],direction)

    def test_posts_and_data(self):
        html = """<blockquote>teaser<a href="https://twitter.com/example/status/123">time</a></blockquote>
        <a href="https://x.com/example">profile</a><a href="https://notx.com/a/status/234">noise</a>
        <img srcset="data:image/png;base64,iVBORw== 1x, main.jpg 2x">
        <a href="https://twitter.com/share">share button</a>
        <img src="test.png?X-Amz-Signature=abc"><img src="test.png?token=abc">"""
        rows = probe.candidates(html, "https://example.org/")
        self.assertEqual(len(rows), 3)
        self.assertEqual(rows[0]["kind"], "post")
        self.assertIn("teaser", rows[0]["label"])
        self.assertEqual(rows[1]["kind"], "profile")
        self.assertEqual(rows[2]["url"], "https://example.org/main.jpg")

    def test_decode_and_hash(self):
        for fmt in ["PNG", "WEBP", "JPEG", "AVIF"]:
            buf = io.BytesIO()
            Image.new("RGB", (100, 125), "navy").save(buf, fmt)
            data = buf.getvalue()
            res = probe.inspect_image(data)
            self.assertEqual((res["format"], res["width"], res["height"]), (fmt, 100, 125))
            self.assertEqual(res["sha256"], probe.inspect_image(data)["sha256"])

    def test_not_an_image(self):
        with patch.object(probe, "fetch", return_value=b"<html>login</html>"):
            self.assertFalse(probe.check("https://example.org/test.jpg")["ok"])

    def test_truncation(self):
        buf = io.BytesIO()
        Image.new("RGB", (200, 240)).save(buf, "JPEG")
        with patch.object(probe, "fetch", return_value=buf.getvalue()[:-10]):
            self.assertFalse(probe.check("https://example.org/poster")["ok"])

    def test_url_policy(self):
        self.assertTrue(probe.shareable("https://example.org/k.jpg?impolicy=fitin"))
        self.assertFalse(probe.shareable("https://example.org/k.jpg?Policy=signed"))
        for value in ["file:///pic.jpg", "http://127.0.0.1/demo.jpg", "https://example.org/?sig=secret"]:
            row = probe.check(value)
            self.assertFalse(row["ok"])
            self.assertNotIn("secret", str(row))


if __name__ == "__main__":
    unittest.main(verbosity=2)
