# Radio Tech Field Prep

Independent study site for the FCC Amateur Radio Technician Class (Element 2) exam. Live at the URL in `site.config.json`.

Not affiliated with or endorsed by the FCC, the NCVEC, or the ARRL.

## Questions

`questions.js` holds all 409 questions of the NCVEC 2026–2030 Technician Class Question Pool, verbatim from the February 19, 2026 public release (which includes the errata issued that day). The NCVEC Question Pool Committee released the pool into the public domain. Figures T-1, T-2 and T-3 are the official pool figures. Built by `python3 build_questions.py` from `questions_src/pool_parsed.json`.

Short explanations are original and were checked against the current 47 CFR Part 97, by calculation, or against the official figures. Questions without a checked explanation show only the official answer and the pool's rule reference.

## Free and Pro

Free: 10-question diagnostic, 140 practice questions (four from each of the 35 groups), review of missed free questions, all 409 official questions on the question bank page, and all reference pages and calculators.
Radio Tech Pro ($9 one-time): all 409 questions in the interactive app, unlimited 35-question exam simulations (26 to pass), missed-question and weak-subelement review, and progress history.

## Build and test

```
python3 build_questions.py
python3 tools/build_pages.py
python3 set_site_url.py
python3 test_radiotech.py
python3 build_deploy.py
```

Deploy `deploy/` only.

## Sources

- NCVEC Technician pool page: https://www.ncvec.org/index.php/2026-2030-technician-question-pool (retrieved December 30, 2026)
- Pool files: "2026-2030 Technician Pool and Syllabus Public Release Feb 19 2026" (docx and pdf), the December 18, 2025 release for comparison, and the three diagram images, all linked from that page.
- 47 CFR Part 97 from eCFR, current as of December 28, 2026: https://www.ecfr.gov/current/title-47/chapter-I/subchapter-D/part-97
- 47 CFR 1.949 from eCFR.

Raw source copies are kept locally in `questions_src/` and are not committed.
