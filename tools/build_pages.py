#!/usr/bin/env python3
"""Generate the static study pages for Radio Tech Field Prep."""
import json, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from pages_common import page, esc

qs = json.loads((ROOT / "questions_src" / "pool_parsed.json").read_text())
sys.path.insert(0, str(ROOT / "tools"))
from explanations import E

SUBS = [("T1", "Commission's Rules", 6), ("T2", "Operating Procedures", 3), ("T3", "Radio Wave Propagation", 3),
        ("T4", "Amateur Radio Practices", 2), ("T5", "Electrical Principles", 4), ("T6", "Electronic and Electrical Components", 4),
        ("T7", "Practical Circuits", 4), ("T8", "Signals and Emissions", 4), ("T9", "Antennas and Feed Lines", 2), ("T0", "Safety", 3)]
NCVEC = "https://www.ncvec.org/index.php/2026-2030-technician-question-pool"
ECFR = "https://www.ecfr.gov/current/title-47/chapter-I/subchapter-D/part-97"

def write(name, content):
    (ROOT / name).write_text(content)
    print("wrote", name)

# ---------- question bank ----------
def bank():
    parts = ['<p>Every question below is copied from the official NCVEC 2026–2030 Technician Class (Element 2) Question Pool, February 19, 2026 public release, which includes the errata issued that day. The pool has 409 questions in 35 groups. The correct answer is marked in green. The NCVEC publishes the pool free on <a href="' + NCVEC + '" rel="noopener noreferrer" target="_blank">its Technician pool page</a>.</p>',
             '<p>Short explanations appear only where they have been checked against the current FCC rules, by calculation, or against the official figures. Other questions show the official answer and the pool\'s rule reference.</p>',
             '<nav aria-label="Subelements"><ul class="link-list">' + "".join(f'<li><a href="#{k}">{k} {esc(n)}</a></li>' for k, n, _ in SUBS) + '</ul></nav>']
    shown_figs = set()
    for k, n, exam in SUBS:
        sub = [q for q in qs if q["id"].startswith(k)]
        parts.append(f'<section id="{k}"><h2>{k} · {esc(n)}</h2><p class="muted">{len(sub)} questions in the pool · {exam} on the exam</p>')
        for q in sub:
            fig = ""
            for f in ("T-1", "T-2", "T-3"):
                if "figure " + f in q["question"]:
                    fig = f'<figure class="pool-figure"><a href="./img/figure-{f.lower().replace("-", "")}.jpg"><img src="./img/figure-{f.lower().replace("-", "")}.jpg" alt="Official NCVEC Figure {f}" loading="lazy"></a><figcaption>Figure {f} (official NCVEC pool figure)</figcaption></figure>'
            lis = "".join(f'<li{" class=\"ans\"" if "ABCD"[i] == q["key"] else ""}>{"ABCD"[i]}. {esc(c)}</li>' for i, c in enumerate(q["choices"]))
            ans = q["choices"]["ABCD".index(q["key"])]
            extra = ""
            if q["id"] in E:
                extra = f'<p>{esc(E[q["id"]])}</p>'
            ref = f'<p class="small-text muted">Pool reference: 47 CFR {esc(q["ref"])}</p>' if q["ref"] else ""
            parts.append(f'<article class="practice-q" id="{q["id"]}"><p class="kicker">{q["id"]}</p><p><strong>{esc(q["question"])}</strong></p>{fig}<ol type="A">{lis}</ol><p><strong>Official answer: {q["key"]}. {esc(ans)}</strong></p>{extra}{ref}</article>')
        parts.append("</section>")
    write("technician-question-bank.html", page(
        "technician-question-bank.html",
        "2026–2030 Technician Question Pool: All 409 Questions and Answers",
        "All 409 official questions from the NCVEC 2026–2030 Technician class question pool, with the correct answer marked and the February 19, 2026 errata applied.",
        "OFFICIAL QUESTION POOL", "All 409 official Technician questions and answers",
        "The complete 2026–2030 Technician question pool, verbatim, free to read, grouped by subelement T1 through T0.",
        "\n".join(parts)))

# ---------- practice test landing ----------
def practice():
    sample_ids = ["T1A01", "T1B11", "T2A02", "T3B11", "T5C09", "T5D04", "T6C09", "T7C01", "T8A01", "T9A01", "T0A01", "T1F03"]
    byid = {q["id"]: q for q in qs}
    blocks = []
    for qid in sample_ids:
        q = byid[qid]
        lis = "".join(f'<li>{"ABCD"[i]}. {esc(c)}</li>' for i, c in enumerate(q["choices"]))
        ans = q["choices"]["ABCD".index(q["key"])]
        ex = f'<p>{esc(E[qid])}</p>' if qid in E else ""
        blocks.append(f'<article class="practice-q"><p class="kicker">{qid}</p><p><strong>{esc(q["question"])}</strong></p><ol type="A">{lis}</ol><details><summary>Show the official answer</summary><p><strong>{q["key"]}. {esc(ans)}</strong></p>{ex}</details></article>')
    body = f"""
<p>The Technician exam has <strong>35 questions</strong>, and you need <strong>26 correct</strong> to pass (47 CFR § 97.503). Every question comes from the NCVEC 2026–2030 Technician pool, which is used for exams from July 1, 2026 through June 30, 2030.</p>
<div class="actions"><a class="btn primary" href="./index.html#home">Open the free study app</a> <a class="btn" href="./technician-question-bank.html">See all 409 questions</a></div>
<section><h2>How the exam is built</h2>
<p>The pool is divided into 10 subelements and 35 groups. The official syllabus calls for one exam question from each group, so a 35-question exam covers every group once. The exam simulator in the study app follows that structure.</p>
<div class="table-wrap"><table class="keep-table"><thead><tr><th>Subelement</th><th>Topic</th><th>Questions on the exam</th><th>Questions in the pool</th></tr></thead><tbody>
{"".join(f'<tr><td>{k}</td><td>{esc(n)}</td><td>{e}</td><td>{sum(1 for q in qs if q["id"].startswith(k))}</td></tr>' for k, n, e in SUBS)}
<tr><td></td><td><strong>Total</strong></td><td><strong>35</strong></td><td><strong>409</strong></td></tr>
</tbody></table></div></section>
<section><h2>What is free and what is Pro</h2>
<ul>
<li><strong>Free:</strong> a 10-question diagnostic, 140 practice questions (four from each group), review of missed free questions, this page, and <a href="./technician-question-bank.html">all 409 official questions with answers</a>. The band plan, calculators, and study guides are free too.</li>
<li><strong>Radio Tech Pro, $9 once:</strong> all 409 questions in the interactive app, unlimited 35-question exam simulations, full missed-question review, weak-subelement review, and progress history.</li>
</ul>
<p>The official questions are published free by the NCVEC. Pro pays for the practice tools on this site.</p></section>
<section><h2>Sample official questions</h2>
<p>These twelve questions are from the official pool. Open each one to see the official answer.</p>
{"".join(blocks)}
</section>
"""
    faqs = [
        ("How many questions are on the Technician exam?", "35 questions. The minimum passing score is 26 correct, under 47 CFR § 97.503."),
        ("Which question pool is used in 2026?", "The NCVEC 2026–2030 Technician Class (Element 2) Question Pool, effective July 1, 2026 through June 30, 2030, with errata issued February 19, 2026."),
        ("Are the official questions free?", "Yes. The NCVEC Question Pool Committee publishes the pool and released it into the public domain."),
    ]
    write("technician-practice-test-2026.html", page(
        "technician-practice-test-2026.html",
        "Technician Practice Test 2026: Free Ham Radio Exam Questions",
        "Free Technician class practice test for the 2026–2030 question pool. 35 questions, 26 to pass. Sample official questions with answers, plus a full exam simulator.",
        "TECHNICIAN CLASS · ELEMENT 2", "Technician practice test for the 2026–2030 pool",
        "Free practice for the FCC Amateur Radio Technician exam, using the official NCVEC question pool in effect from July 1, 2026.",
        body, faqs))

bank()
practice()

# ---------- study guide ----------
def study():
    rows = "".join(f'<tr><td>{k}</td><td>{esc(n)}</td><td>{e}</td></tr>' for k, n, e in SUBS)
    body = f"""
<p>To earn a Technician license you pass one written exam, Element 2: 35 questions, with 26 correct needed to pass (47 CFR §§ 97.501 and 97.503). Exams are given by volunteer examiners coordinated by a VEC. This guide walks through the ten subelements of the 2026–2030 pool.</p>
<section><h2>Exam at a glance</h2><ul>
<li>35 multiple-choice questions, each with four choices and one correct answer.</li>
<li>26 correct to pass.</li>
<li>One question from each of the 35 groups in the pool.</li>
<li>Pool in use: July 1, 2026 through June 30, 2030.</li>
<li>License term: normally 10 years (47 CFR § 97.25).</li>
</ul></section>
<section><h2>The ten subelements</h2><div class="table-wrap"><table class="keep-table"><thead><tr><th>Subelement</th><th>Topic</th><th>Exam questions</th></tr></thead><tbody>{rows}</tbody></table></div></section>
<section><h2>T1 · Commission's Rules</h2><p>Six exam questions, the largest share. Focus on the rules that come up again and again:</p><ul>
<li>The basis and purpose of the amateur service (97.1), and that the FCC regulates it.</li>
<li>Technician privileges: VHF and UHF bands, plus CW on parts of 80, 40 and 15 meters, and CW, data and phone on parts of 10 meters. See the <a href="./technician-band-plan.html">band plan page</a>.</li>
<li>Power: 200 W PEP for Technicians on their HF segments, and 1.5 kW PEP otherwise, except where a specific limit applies (97.313).</li>
<li>Licenses: new grants are Technician, General and Amateur Extra; 10-year term; renewal up to 90 days early; 2-year grace period, during which you may not transmit until renewed.</li>
<li>Station identification at least every 10 minutes and at the end of each communication (97.119).</li>
<li>Control operator: required whenever the station transmits; the licensee designates the control operator; privileges follow the control operator's class.</li>
</ul></section>
<section><h2>T2 · Operating Procedures</h2><p>Calling, repeater use, offsets and access tones, and public service. Remember that a band plan is a voluntary guideline, while frequency privileges are set by the FCC rules. The pool gives 146.520 MHz as the national calling frequency for FM simplex on 2 meters, and plus or minus 600 kHz as a common 2-meter repeater offset.</p></section>
<section><h2>T3 · Radio Wave Propagation</h2><p>Wavelength and frequency move in opposite directions: wavelength (meters) is about 300 divided by frequency in MHz. Learn the names HF (3–30 MHz), VHF (30–300 MHz) and UHF (300–3000 MHz), and propagation modes such as sporadic E, meteor scatter, auroral propagation, tropospheric ducting and F-region skip. Try the <a href="./ham-radio-calculators.html">wavelength calculator</a>.</p></section>
<section><h2>T4 · Amateur Radio Practices</h2><p>Connecting equipment: microphones, power meters, power sources, computers for digital modes, and SWR meters. Also operating controls such as squelch, RIT, filters, noise blanker and memory channels.</p></section>
<section><h2>T5 · Electrical Principles</h2><p>Units and prefixes, Ohm's law (E = I × R), and power (P = I × E). Several questions ask you to calculate a value, so practice rearranging the formulas. The <a href="./ham-radio-calculators.html">Ohm's law calculator</a> shows the steps.</p></section>
<section><h2>T6 · Electronic and Electrical Components</h2><p>Resistors, capacitors, inductors, diodes, transistors, and schematic symbols. Some questions refer to official figures T-1, T-2 and T-3, which are shown with those questions on the <a href="./technician-question-bank.html">question bank page</a>.</p></section>
<section><h2>T7 · Practical Circuits</h2><p>Receivers, transmitters and amplifiers, common problems such as overload and RF feedback, SWR and feed line trouble, dummy loads, and using a multimeter safely.</p></section>
<section><h2>T8 · Signals and Emissions</h2><p>FM and SSB, signal bandwidths, satellite operation, direction finding, contests, grid locators, and digital modes such as packet, FT8 and other WSJT modes, APRS and DMR.</p></section>
<section><h2>T9 · Antennas and Feed Lines</h2><p>Polarization, gain, beam antennas, mobile antennas, resonant length, coax and connectors, SWR, and antenna tuners. A half-wave dipole is about 468 divided by frequency in MHz feet long, as an approximation.</p></section>
<section><h2>T0 · Safety</h2><p>Electrical safety, fuses and grounding, lightning protection, tower and antenna safety, and RF exposure, including duty cycle and who is responsible for compliance (the station licensee).</p></section>
<section><h2>A simple study plan</h2><ol>
<li>Take the free 10-question diagnostic in the <a href="./index.html">study app</a> to see where you stand.</li>
<li>Read the <a href="./technician-question-bank.html">official questions</a> one subelement at a time, starting with T1 and T0.</li>
<li>Practice each subelement, and review the questions you miss.</li>
<li>Take full 35-question simulations until you score above 26 consistently.</li>
</ol></section>
"""
    write("technician-study-guide.html", page(
        "technician-study-guide.html",
        "Technician Class Study Guide (2026–2030 Pool) | Radio Tech Field Prep",
        "A Technician class ham radio study guide for the 2026–2030 question pool: exam format, all ten subelements T1 to T0, key FCC rules, and a simple study plan.",
        "STUDY GUIDE", "Technician class study guide",
        "What the Technician exam covers, subelement by subelement, for the NCVEC pool in effect from July 1, 2026 through June 30, 2030.",
        body))

study()

# ---------- band plan ----------
def bandplan():
    hf = [
        ("80 m", "3.525–3.600 MHz", "CW only", "200 W PEP"),
        ("40 m", "7.025–7.125 MHz", "CW only", "200 W PEP"),
        ("15 m", "21.025–21.200 MHz", "CW only", "200 W PEP"),
        ("10 m", "28.000–28.300 MHz", "CW, RTTY and data", "200 W PEP"),
        ("10 m", "28.300–28.500 MHz", "CW and phone (J3E and R3E)", "200 W PEP"),
    ]
    vhf = [
        ("6 m", "50–54 MHz", "CW; MCW, phone, image, RTTY and data from 50.1 MHz", "1.5 kW PEP"),
        ("2 m", "144–148 MHz", "CW; MCW, phone, image, RTTY, data and test from 144.1 MHz", "1.5 kW PEP"),
        ("1.25 m", "222–225 MHz", "CW, RTTY, data, test, MCW, phone, SS and image", "1.5 kW PEP"),
        ("70 cm", "420–450 MHz", "CW, MCW, phone, image, RTTY, data, SS and test", "1.5 kW PEP, with area limits"),
        ("33 cm", "902–928 MHz", "CW, MCW, phone, image, RTTY, data, SS, test and pulse", "1.5 kW PEP, with area limits"),
        ("23 cm", "1240–1300 MHz", "CW, MCW, phone, image, RTTY, data, SS and test", "1.5 kW PEP"),
        ("13 cm and shorter", "2300 MHz and above", "See 47 CFR §§ 97.301(a) and 97.305(c)", "1.5 kW PEP, with band limits"),
    ]
    def table(rows):
        return '<div class="table-wrap"><table class="keep-table"><thead><tr><th>Band</th><th>Frequencies (Region 2)</th><th>Emissions for a Technician</th><th>Maximum power</th></tr></thead><tbody>' + "".join("<tr>" + "".join(f"<td>{esc(c)}</td>" for c in r) + "</tr>" for r in rows) + "</tbody></table></div>"
    body = f"""
<p>A Technician may transmit on the VHF, UHF and microwave bands listed in 47 CFR § 97.301(a), and on parts of 80, 40, 15 and 10 meters listed in § 97.301(e). Which emissions are allowed comes from §§ 97.305 and 97.307, and power limits from § 97.313. These are <span class="tag-law">FCC rules</span>. Band plans that suggest where to use each mode inside those limits are <span class="tag-vol">voluntary</span>.</p>
<section><h2><span class="tag-law">FCC rules:</span> Technician HF privileges</h2>
{table(hf)}
<p>On 80, 40 and 15 meters, § 97.307(f)(9) limits Novice and Technician operators to CW. On 10 meters, § 97.307(f)(10) lets them use CW or phone emissions J3E and R3E from 28.3 to 28.5 MHz. CW is allowed on any frequency authorized to the control operator (§ 97.305(a)). The 200 W PEP limit is § 97.313(c)(2).</p></section>
<section><h2><span class="tag-law">FCC rules:</span> Technician VHF, UHF and microwave privileges</h2>
{table(vhf)}
<ul>
<li>50.0–50.1 MHz and 144.0–144.1 MHz are CW only, because other emission types start at 50.1 and 144.1 MHz (§ 97.305(c)).</li>
<li>The 219–220 MHz segment is limited to data, with a 50 W PEP limit (§§ 97.305(c), 97.313(h)), and has its own conditions in § 97.303.</li>
<li>Except for specific restrictions, the maximum is 1.5 kW PEP (§ 97.313(b)). Every station must use the minimum power needed (§ 97.313(a)).</li>
<li>Where the amateur service is secondary, amateurs must avoid interfering with primary users (§ 97.303). Some bands have geographic limits, for example near military areas on 70 cm (§ 97.313(f)).</li>
</ul>
<p>Frequencies are for ITU Region 2, which includes the contiguous United States. Check <a href="{ECFR}" rel="noopener noreferrer" target="_blank">47 CFR Part 97 on eCFR</a> before relying on this table for operating.</p></section>
<section><h2><span class="tag-vol">Voluntary:</span> band plans</h2>
<p>A band plan is a voluntary guideline for using different modes or activities within an amateur band, beyond the privileges the FCC sets (official pool question T2A10). Band plans are written by amateur groups, not by the FCC, and following them is good practice rather than law.</p>
<p>This page does not reproduce any organization's band plan chart. Two voluntary conventions appear in the official question pool:</p>
<ul>
<li>146.520 MHz is the national calling frequency for FM simplex on 2 meters (T2A02).</li>
<li>A common repeater offset is plus or minus 600 kHz on 2 meters (T2A01) and plus or minus 5 MHz on 70 centimeters (T2A03).</li>
</ul>
<p>Local repeater channels are coordinated by volunteer frequency coordinators (47 CFR § 97.3(a)(22)).</p></section>
"""
    faqs = [
        ("Can a Technician use voice on HF?", "On HF, a Technician may use phone only on 10 meters, from 28.300 to 28.500 MHz. On 80, 40 and 15 meters, Technicians are limited to CW."),
        ("What is the Technician power limit on HF?", "200 W PEP on the Technician HF segments, under 47 CFR § 97.313(c)(2)."),
        ("Is a band plan the same as FCC privileges?", "No. FCC privileges are law. A band plan is a voluntary guideline for using modes within those privileges."),
    ]
    write("technician-band-plan.html", page(
        "technician-band-plan.html",
        "Technician Band Plan and Frequency Privileges (FCC Rules)",
        "Technician class frequency privileges from 47 CFR 97.301, 97.305 and 97.313: HF CW segments, 10 meter phone, VHF and UHF bands, power limits, and how voluntary band plans differ.",
        "BAND PRIVILEGES", "Technician band privileges and band plan",
        "Where a Technician may transmit, which modes are allowed, and the power limits, taken from the current FCC rules, with voluntary band plans kept separate.",
        body, faqs))

bandplan()

# ---------- calculators ----------
def calcs():
    body = """
<p>Four free calculators for Technician study and everyday station use. Wavelength uses the speed of light, 299,792,458 meters per second. Results update as you type.</p>
<section class="calc" id="wavelength"><h2>Wavelength and frequency</h2>
<p>Wavelength = speed of light ÷ frequency. Enter a frequency, or a wavelength to find the frequency.</p>
<div class="calc-grid">
<label for="wl-value">Value<input id="wl-value" type="number" inputmode="decimal" step="any" value="146.52"></label>
<label for="wl-unit">This value is<select id="wl-unit"><option value="mhz">Frequency in MHz</option><option value="khz">Frequency in kHz</option><option value="m">Wavelength in meters</option><option value="ft">Wavelength in feet</option></select></label>
</div><output class="out" id="wl-out" for="wl-value wl-unit"></output>
<p class="fine">The common rule of thumb, wavelength in meters ≈ 300 ÷ frequency in MHz, is a rounded version of the same formula.</p></section>

<section class="calc" id="dipole"><h2>Half-wave dipole length</h2>
<p>A half-wave dipole is about half a wavelength long. In practice it is a little shorter than the free-space half wavelength, and 468 ÷ frequency in MHz gives a common estimate in feet. The exact length depends on the wire, height and surroundings, so cut it long and trim.</p>
<div class="calc-grid"><label for="dp-freq">Frequency in MHz<input id="dp-freq" type="number" inputmode="decimal" step="any" value="28.4"></label></div>
<output class="out" id="dp-out" for="dp-freq"></output></section>

<section class="calc" id="ohms"><h2>Ohm's law and power</h2>
<p>Enter any two of voltage (E, volts), current (I, amperes), resistance (R, ohms) and power (P, watts). Ohm's law: E = I × R. Power: P = E × I.</p>
<div class="calc-grid">
<label for="oh-e">Voltage E (volts)<input id="oh-e" type="number" inputmode="decimal" step="any" value="13.8"></label>
<label for="oh-i">Current I (amperes)<input id="oh-i" type="number" inputmode="decimal" step="any" value="10"></label>
<label for="oh-r">Resistance R (ohms)<input id="oh-r" type="number" inputmode="decimal" step="any"></label>
<label for="oh-p">Power P (watts)<input id="oh-p" type="number" inputmode="decimal" step="any"></label>
</div><output class="out" id="oh-out"></output></section>

<section class="calc" id="db"><h2>Decibels (power)</h2>
<p>For power, dB = 10 × log10(power ratio). A ratio of 2 is about 3 dB, and a ratio of 10 is 10 dB.</p>
<div class="calc-grid">
<label for="db-mode">Calculate<select id="db-mode"><option value="ratio">dB from a power ratio</option><option value="db">Power ratio from dB</option><option value="powers">dB from two powers</option></select></label>
<label for="db-value">Power ratio, dB, or output power (W)<input id="db-value" type="number" inputmode="decimal" step="any" value="2"></label>
<label for="db-ref">Reference power (W), for two powers<input id="db-ref" type="number" inputmode="decimal" step="any" value="1"></label>
</div><output class="out" id="db-out"></output></section>
<p class="fine">These calculators are study aids. Check antenna and safety decisions with measurements.</p>
"""
    write("ham-radio-calculators.html", page(
        "ham-radio-calculators.html",
        "Ham Radio Calculators: Wavelength, Dipole, Ohm's Law, dB",
        "Free ham radio calculators: frequency to wavelength, half-wave dipole length, Ohm's law and power from any two values, and decibel power ratios.",
        "FREE TOOLS", "Ham radio calculators",
        "Wavelength and frequency, half-wave dipole length, Ohm's law and power, and decibels, with the formulas shown.",
        body, scripts='<script src="./calc.js"></script>'))

calcs()

# ---------- pool changes ----------
def changes():
    import re
    def parse(f):
        lines = [l.strip() for l in (ROOT / "questions_src" / f).read_text().splitlines()]
        res, cur = {}, None
        for l in lines:
            m = re.match(r'^(T\d[A-F]\d\d)\s*\(([A-D])\)\s*(?:\[([^\]]*)\])?\s*$', l)
            if m:
                cur = m.group(1); res[cur] = []; continue
            if cur:
                if l == "~~": cur = None; continue
                if l: res[cur].append(l)
        return {k: " ".join(v) for k, v in res.items()}
    dec, feb = parse("dec18.txt"), parse("feb19.txt")
    changed = [k for k in feb if dec[k] != feb[k]]
    rows = ""
    for k in changed:
        q1 = re.split(r'\s(?=A\. )', dec[k])[0]
        q2 = re.split(r'\s(?=A\. )', feb[k])[0]
        rows += f'<tr><td>{k}</td><td>{esc(q1)}</td><td>{esc(q2)}</td></tr>'
    body = f"""
<p>The NCVEC 2026–2030 Technician Class (Element 2) Question Pool is effective <strong>July 1, 2026 through June 30, 2030</strong>. It was released on December 18, 2025, and the NCVEC issued errata on February 19, 2026 that changed the wording of four questions. This site uses the February 19, 2026 release, so all four corrections are included.</p>
<section><h2>The February 19, 2026 errata</h2>
<p>Comparing the December 18, 2025 and February 19, 2026 releases question by question shows exactly {len(changed)} changed questions, the same four listed on the NCVEC page. Only the question wording changed.</p>
<div class="table-wrap"><table class="keep-table"><thead><tr><th>Question</th><th>December 18, 2025 wording</th><th>February 19, 2026 wording</th></tr></thead><tbody>{rows}</tbody></table></div></section>
<section><h2>Pool size and structure</h2>
<ul>
<li>409 questions in 35 groups, T1A through T0C. No question numbers are skipped, and the NCVEC errata list no withdrawn questions.</li>
<li>The exam has 35 questions, one from each group, and 26 correct are needed to pass.</li>
<li>Three official figures, T-1, T-2 and T-3, are used by questions in groups T6A, T6C and T6D.</li>
</ul></section>
<section><h2>Next change</h2>
<p>The pool stays in use through June 30, 2030. A new Technician pool is expected to take effect July 1, 2030. If the NCVEC issues further errata before then, this site will be updated.</p></section>
<p>Source: <a href="{NCVEC}" rel="noopener noreferrer" target="_blank">NCVEC 2026–2030 Technician Question Pool page</a>.</p>
"""
    write("2026-2030-pool-changes.html", page(
        "2026-2030-pool-changes.html",
        "2026–2030 Technician Pool: Effective Dates and February 2026 Errata",
        "The NCVEC 2026–2030 Technician question pool is effective July 1, 2026 through June 30, 2030. See the four questions changed by the February 19, 2026 errata.",
        "QUESTION POOL", "The 2026–2030 Technician pool and its errata",
        "When the current Technician pool applies, and the four questions corrected by the NCVEC errata of February 19, 2026.",
        body))
    print("changed", changed)

changes()

# ---------- rules summary ----------
def rules():
    body = f"""
<p>Part 97 of Title 47 of the Code of Federal Regulations is the FCC's rules for the Amateur Radio Service. This summary covers rules that matter most to new Technicians, checked against the current eCFR text on December 30, 2026. It is a study aid, not legal advice; the rule text controls.</p>
<section><h2>License and control operator</h2><ul>
<li>When transmitting, each amateur station must have a control operator (§ 97.7).</li>
<li>The station licensee designates the control operator. If the control operator is someone else, both are equally responsible for proper operation (§ 97.103).</li>
<li>A station may only be operated within the privileges of the control operator's license class (§ 97.105(b)).</li>
<li>Any station may be remotely controlled (§ 97.109(c)). Repeaters may be automatically controlled (§ 97.205(d)).</li>
</ul></section>
<section><h2>Station identification</h2><ul>
<li>Transmit your assigned call sign at the end of each communication, and at least every 10 minutes during a communication (§ 97.119(a)).</li>
<li>Identification may be by CW, or by phone in English. A phonetic alphabet is encouraged (§ 97.119(b)).</li>
<li>Transmissions to control a model craft do not need on-air identification if the transmitter carries a label with the call sign and the licensee's name and address (§ 97.215(a)).</li>
</ul></section>
<section><h2>Frequencies and power</h2><ul>
<li>Technician privileges are listed in § 97.301(a) and (e). See the <a href="./technician-band-plan.html">band privileges page</a>.</li>
<li>Use the minimum power needed. The maximum is 1.5 kW PEP, except where a specific limit applies. Technicians are limited to 200 W PEP on their HF segments (§ 97.313).</li>
</ul></section>
<section><h2>Prohibited transmissions</h2><ul>
<li>Willful or malicious interference (§ 97.101(d)).</li>
<li>Broadcasting, and one-way transmissions except as the rules specifically allow (§ 97.113(b)).</li>
<li>Music using a phone emission, messages encoded to obscure their meaning, and obscene or indecent language, except as the rules provide (§ 97.113(a)(4)).</li>
<li>Communications for hire or for material compensation, except for listed exceptions such as classroom instruction (§ 97.113(a)).</li>
</ul></section>
<section><h2>Third-party and international communications</h2><ul>
<li>Third-party communications are messages sent on behalf of another person (§ 97.3(a)(47)).</li>
<li>Messages to a foreign station on behalf of a third party are allowed only for emergency or disaster relief, or where that country has an arrangement with the United States (§ 97.115(a)(2)).</li>
<li>International communications are limited to those incidental to the purposes of the amateur service and remarks of a personal character (§ 97.117).</li>
</ul></section>
<section><h2>License term and renewal</h2><ul>
<li>Normally a 10-year term (§ 97.25).</li>
<li>Renewal may be filed no sooner than 90 days before expiration (§ 1.949).</li>
<li>After expiration there is a 2-year grace period to renew, but no operating privileges until the license is renewed (§ 97.21(b)).</li>
<li>Keep a correct email address on file. Revocation or suspension may result if FCC correspondence is returned as undeliverable (§ 97.23).</li>
</ul></section>
<section><h2>RF exposure and inspection</h2><ul>
<li>Licensees must ensure compliance with the FCC RF exposure requirements (§ 97.13(c)).</li>
<li>The station and station records must be made available for inspection upon request by an FCC representative (§ 97.103(c)).</li>
</ul></section>
<p>Read the rules: <a href="{ECFR}" rel="noopener noreferrer" target="_blank">47 CFR Part 97 on eCFR</a>.</p>
"""
    write("fcc-part-97-rules-summary.html", page(
        "fcc-part-97-rules-summary.html",
        "FCC Part 97 Rules Summary for Technician Operators",
        "A plain-English summary of key FCC Part 97 rules for new Technician licensees: control operator, station identification, power, prohibited transmissions, third-party traffic, renewal and RF exposure.",
        "FCC RULES", "FCC Part 97 rules summary",
        "Key amateur radio rules for new Technicians, in plain English, with section numbers so you can read the rule itself.",
        body))

rules()

# ---------- sources ----------
def sources():
    body = f"""
<p>Last checked December 30, 2026.</p>
<section><h2>Question pool</h2><ul>
<li><a href="{NCVEC}" rel="noopener noreferrer" target="_blank">NCVEC 2026–2030 Technician Question Pool</a>. The page states: "The NCVEC Question Pool Committee (QPC) hereby releases the 2026-2030 Technician Class (Element 2) Question Pool into the public domain." The questions on this site are copied from the February 19, 2026 public release.</li>
<li>Figures T-1, T-2 and T-3 are the official pool figures published by the NCVEC with the pool, and are shown unaltered apart from scaling.</li>
<li><a href="https://www.ncvec.org/index.php/amateur-question-pools" rel="noopener noreferrer" target="_blank">NCVEC amateur question pools overview</a>.</li>
</ul></section>
<section><h2>FCC rules</h2><ul>
<li><a href="{ECFR}" rel="noopener noreferrer" target="_blank">47 CFR Part 97, Amateur Radio Service, on eCFR</a> (current text, up to date as of December 28, 2026). Works of the U.S. federal government are not subject to copyright in the United States.</li>
<li><a href="https://www.ecfr.gov/current/title-47/section-1.949" rel="noopener noreferrer" target="_blank">47 CFR § 1.949, renewal applications</a>.</li>
</ul></section>
<section><h2>What is original here</h2><p>Short explanations, study guides, the band privilege tables, and the calculators were written for this site. Questions and answer choices are the official pool text. No ARRL charts or text are used.</p></section>
<section><h2>Independence</h2><p>Radio Tech Field Prep is an independent study aid. It is not affiliated with or endorsed by the Federal Communications Commission, the National Conference of Volunteer Examiner Coordinators (NCVEC), or the American Radio Relay League (ARRL). It does not administer exams or issue licenses.</p></section>
<section><h2>Contact</h2><p>Questions or corrections: <a href="mailto:ari.thread1@gmail.com">ari.thread1@gmail.com</a>.</p></section>
"""
    write("sources.html", page("sources.html", "Sources and Licensing | Radio Tech Field Prep",
        "Sources used by Radio Tech Field Prep: the NCVEC 2026–2030 Technician question pool and its public-domain release, and the FCC Part 97 rules on eCFR.",
        "SOURCES", "Sources", "Where the questions, figures and rules on this site come from, and the terms that allow their use.", body, more=True))

sources()
