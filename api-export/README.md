# API export for radiotech-prep

Not deployed. For the later x402 API integration pass.

- questions.json: 409 official NCVEC 2026-2030 Technician questions in the PracticeQuestion schema (id, section, topic, question, choices, answerIndex, explanation, citation), plus group, official flag and figure. explanation is empty where no checked explanation was written.
- band-privileges.json: Technician privileges from 47 CFR 97.301, 97.305, 97.307(f) and 97.313 (Region 2).
- calculators.json: formulas used by the site calculators.

Proposed endpoints:
- GET /v1/radiotech/questions?group=T1A..T0C|subelement=T1..T0|all&n=1..10&seed=  (free sample /v1/radiotech/sample)
- GET /v1/radiotech/band-privileges?freq_mhz=
- GET /v1/radiotech/rf-calc?op=wavelength|dipole|ohms|db&...
