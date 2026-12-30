#!/usr/bin/env python3
"""Build questions.js from the NCVEC Feb 19 2026 DOCX (parsed into questions_src/pool_parsed.json).

Re-parse: see tools/parse_pool.py. Explanations come from tools/explanations.py.
"""
import json, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "tools"))
from explanations import E

pool = json.loads((ROOT / "questions_src" / "pool_parsed.json").read_text())
SUBS = {
 "T1": "Commission's Rules", "T2": "Operating Procedures", "T3": "Radio Wave Propagation",
 "T4": "Amateur Radio Practices", "T5": "Electrical Principles", "T6": "Electronic and Electrical Components",
 "T7": "Practical Circuits", "T8": "Signals and Emissions", "T9": "Antennas and Feed Lines", "T0": "Safety",
}
import re
out = []
for q in pool:
    fig = None
    m = re.search(r"figure (T-[123])", q["question"])
    if m: fig = m.group(1)
    item = {
        "id": q["id"],
        "section": q["id"][:2],
        "group": q["id"][:3],
        "topic": SUBS[q["id"][:2]],
        "question": q["question"],
        "choices": q["choices"],
        "answerIndex": "ABCD".index(q["key"]),
        "explanation": E.get(q["id"], ""),
        "citation": ("47 CFR " + " and ".join("§ " + r.strip() if not r.strip().startswith("(") else r.strip() for r in q["ref"].split(","))) if q["ref"] else "",
        "official": True,
    }
    if fig: item["figure"] = fig
    out.append(item)
# Free set: 4 questions per group (140 total), spread evenly through each group.
from collections import OrderedDict
groups = OrderedDict()
for it in out: groups.setdefault(it["group"], []).append(it)
for g, items in groups.items():
    n = len(items)
    picks = sorted(set(min(n - 1, int(i * n / 4)) for i in range(4)))
    k = 0
    while len(picks) < 4:
        if k not in picks: picks.append(k)
        k += 1
    for i in picks: items[i]["free"] = True
for it in out: it.setdefault("free", False)
js = ("// NCVEC 2026-2030 Technician Class (Element 2) Question Pool, released into the public domain by the\n"
      "// NCVEC Question Pool Committee. Verbatim text from the Feb 19, 2026 public release (errata applied).\n"
      "// Explanations are original notes by Radio Tech Field Prep. Built by build_questions.py.\n"
      "(function (root) {\n  \"use strict\";\n  const questions = " + json.dumps(out, ensure_ascii=False, indent=2) +
      ";\n  if (typeof module !== \"undefined\" && module.exports) module.exports = questions;\n  else root.RT_QUESTIONS = questions;\n})(typeof window !== \"undefined\" ? window : globalThis);\n")
(ROOT / "questions.js").write_text(js)
print(len(out), "questions;", sum(1 for i in out if i["free"]), "free;", sum(1 for i in out if i["explanation"]), "explained")
