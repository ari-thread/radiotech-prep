#!/usr/bin/env python3
"""Copy only public files into deploy/."""
import shutil
from pathlib import Path
ROOT = Path(__file__).resolve().parent
OUT = ROOT / "deploy"
if OUT.exists(): shutil.rmtree(OUT)
OUT.mkdir()
files = ["index.html", "styles.css", "app.js", "questions.js", "config.js", "license.js", "unlock.html", "unlock.js", "calc.js",
         "robots.txt", "sitemap.xml", "manifest.webmanifest", "favicon.svg", "llms.txt", "404.html",
         "technician-practice-test-2026.html", "technician-question-bank.html", "technician-study-guide.html",
         "technician-band-plan.html", "ham-radio-calculators.html", "2026-2030-pool-changes.html",
         "fcc-part-97-rules-summary.html", "sources.html", "google9a39828cd19982e6.html",
         "img/figure-t1.jpg", "img/figure-t2.jpg", "img/figure-t3.jpg", "img/og.png"]
files += [p.name for p in ROOT.glob("*.txt") if len(p.stem) == 32 and all(c in "0123456789abcdef" for c in p.stem)]
for f in files:
    (OUT / f).parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(ROOT / f, OUT / f)
print(len(files), "files in deploy/")
