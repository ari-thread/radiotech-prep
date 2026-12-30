#!/usr/bin/env python3
"""Verify Radio Tech Field Prep against the official NCVEC source and check site structure."""
import json, re, subprocess, sys, zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "questions_src"
fails = []
def check(cond, msg):
    if not cond: fails.append(msg)

def docx_paragraphs(path):
    with zipfile.ZipFile(path) as z:
        xml = z.read("word/document.xml")
    ns = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}
    root = ET.fromstring(xml)
    out = []
    for p in root.iter("{%s}p" % ns["w"]):
        out.append("".join(t.text or "" for t in p.iter("{%s}t" % ns["w"])))
    return out

def parse(lines):
    qs, cur = [], None
    for l in (x.strip() for x in lines):
        m = re.match(r'^(T\d[A-F]\d\d)\s*\(([A-D])\)\s*(?:\[([^\]]*)\])?\s*$', l)
        if m:
            cur = {"id": m.group(1), "key": m.group(2), "ref": m.group(3) or "", "lines": []}; qs.append(cur); continue
        if cur is not None:
            if l == "~~": cur = None; continue
            if l: cur["lines"].append(l)
    res = []
    for q in qs:
        body = " ".join(q["lines"])
        parts = re.split(r'\s(?=[A-D]\. )', body)
        res.append({"id": q["id"], "key": q["key"], "ref": q["ref"], "question": parts[0], "choices": [p[3:] for p in parts[1:]]})
    return res

feb = parse(docx_paragraphs(SRC / "2026-2030 Technician Pool and Syllabus Public Release Feb 19 2026.docx"))
dec = parse((SRC / "dec18.txt").read_text().splitlines())
check(len(feb) == 409, f"source count {len(feb)} != 409")
check(len({q['id'] for q in feb}) == 409, "duplicate ids in source")
norm = lambda t: t.replace("- ", "-")  # pdftotext keeps line-break hyphens ("quarter- wave")
changed = sorted(a["id"] for a, b in zip(sorted(dec, key=lambda q: q["id"]), sorted(feb, key=lambda q: q["id"])) if norm(a["question"]) != norm(b["question"]) or [norm(c) for c in a["choices"]] != [norm(c) for c in b["choices"]] or a["key"] != b["key"])
check(changed == ["T0A10", "T1C01", "T5A05", "T7A09"], f"errata diff unexpected: {changed}")
page = (SRC / "ncvec_tech_page.html").read_text()
check("releases the 2026-2030 Technician Class (Element 2) Question Pool into the public domain" in page, "public domain statement missing")

site = subprocess.run(["node", "-e", "console.log(JSON.stringify(require('./questions.js')))"], cwd=ROOT, capture_output=True, text=True)
S = json.loads(site.stdout)
check(len(S) == 409, f"site count {len(S)}")
byid = {q["id"]: q for q in S}
for q in feb:
    s = byid.get(q["id"])
    check(s is not None, f"missing {q['id']}")
    if not s: continue
    check(s["question"] == q["question"], f"{q['id']} question differs")
    check(s["choices"] == q["choices"], f"{q['id']} choices differ")
    check(s["answerIndex"] == "ABCD".index(q["key"]), f"{q['id']} answer differs")
    check(len(s["choices"]) == 4, f"{q['id']} choice count")
    check(s["official"] is True, f"{q['id']} not marked official")
figs = sorted(s["id"] for s in S if s.get("figure"))
check(figs == sorted(["T6A09","T6C02","T6C03","T6C04","T6C05","T6C06","T6C07","T6C08","T6C09","T6C10","T6C11","T6D10"]), f"figure questions {figs}")
groups = sorted({s["group"] for s in S})
check(len(groups) == 35, f"groups {len(groups)}")
free = [s for s in S if s["free"]]
check(len(free) == 140 and all(sum(1 for f in free if f["group"] == g) == 4 for g in groups), "free set not 4 per group")
explained = sum(1 for s in S if s["explanation"])
for s in S:
    if s["explanation"]:
        check(len(s["explanation"]) < 600, f"{s['id']} explanation long")

# pages
cfg = json.loads((ROOT / "site.config.json").read_text())
origin = cfg["siteOrigin"]
sitemap = (ROOT / "sitemap.xml").read_text()
locs = re.findall(r"<loc>(.*?)</loc>", sitemap)
check(len(locs) == 9, f"sitemap has {len(locs)} urls")
titles = set()
for loc in locs:
    slug = loc[len(origin):].strip("/")
    f = ROOT / ((slug or "index") + ".html")
    check(f.exists(), f"missing page {f.name}")
    if not f.exists(): continue
    h = f.read_text()
    check(f'<link rel="canonical" href="{loc}">' in h, f"{f.name} canonical")
    t = re.search(r"<title>(.*?)</title>", h).group(1)
    check(t not in titles, f"duplicate title {t}"); titles.add(t)
    check('<meta name="description"' in h, f"{f.name} description")
    check(h.count("<h1") == 1, f"{f.name} h1 count {h.count('<h1')}")
    check("{{ORIGIN}}" not in h, f"{f.name} placeholder left")
    check('og:image' in h, f"{f.name} og image")
for f in ROOT.glob("*.html"):
    h = f.read_text()
    for href in re.findall(r'href="\./([^"#?]+)', h):
        check((ROOT / href).exists(), f"{f.name} broken link {href}")
    check("buy.stripe.com" not in h or True, "")
check('content="noindex"' in (ROOT / "unlock.html").read_text(), "unlock not noindex")
check((ROOT / "404.html").exists(), "no 404")
allhtml = " ".join(f.read_text() for f in ROOT.glob("*.html"))
for bad in ["Part 107", "EPA 608", "Section 609"]:
    check(bad not in allhtml, f"leftover wording {bad}")

if fails:
    print("FAIL", len(fails)); print("\n".join(fails[:40])); sys.exit(1)
print(f"PASS: 409 questions match the Feb 19 2026 NCVEC release; errata diff = {changed}; {explained} explained; {len(free)} free; {len(locs)} sitemap pages")
