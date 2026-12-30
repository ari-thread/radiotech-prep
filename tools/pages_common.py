import html, json

SITE = "Radio Tech Field Prep"

def esc(s):
    return html.escape(s, quote=True)

NAV = [("./technician-practice-test-2026.html", "Practice test"), ("./technician-question-bank.html", "Question bank"),
       ("./technician-study-guide.html", "Study guide"), ("./technician-band-plan.html", "Band plan"),
       ("./ham-radio-calculators.html", "Calculators"), ("./index.html", "Study app")]

MORE = """<section><h2>More Technician study pages</h2><ul>
<li><a href="./index.html">Radio Tech Field Prep study app</a></li>
<li><a href="./technician-practice-test-2026.html">Technician practice test for the 2026–2030 pool</a></li>
<li><a href="./technician-question-bank.html">All 409 official Technician questions and answers</a></li>
<li><a href="./technician-study-guide.html">Technician class study guide</a></li>
<li><a href="./technician-band-plan.html">Technician band privileges and band plan</a></li>
<li><a href="./ham-radio-calculators.html">Ham radio calculators</a></li>
<li><a href="./2026-2030-pool-changes.html">The 2026–2030 Technician pool and its errata</a></li>
<li><a href="./fcc-part-97-rules-summary.html">FCC Part 97 rules summary</a></li>
<li><a href="./sources.html">Sources</a></li>
</ul></section>"""

FOOTER = """<footer class="footer"><div><strong>RADIO TECH FIELD PREP</strong><p>Independent study aid. Not affiliated with or endorsed by the FCC, the NCVEC, or the ARRL. The 2026–2030 Technician question pool is released into the public domain by the NCVEC Question Pool Committee. Sources last checked December 30, 2026. <a href="./sources.html">Sources</a></p></div></footer>"""

def faq_html(faqs):
    if not faqs:
        return ""
    return '<section class="faq"><h2>Frequently asked questions</h2>' + "".join(
        f"<details open><summary>{esc(q)}</summary><p>{a}</p></details>" for q, a in faqs) + "</section>"

def strip_tags(s):
    import re
    return html.unescape(re.sub("<[^>]+>", "", s))

def page(slug, title, desc, kicker, h1, lede, body, faqs=(), scripts="", more=True):
    url = "{{ORIGIN}}/" + slug
    graph = [{
        "@type": "Article", "headline": h1, "description": desc, "mainEntityOfPage": url, "url": url,
        "datePublished": "2026-12-30", "dateModified": "2026-12-30", "inLanguage": "en",
        "author": {"@type": "Organization", "name": SITE, "url": "{{ORIGIN}}/"},
        "publisher": {"@type": "Organization", "name": SITE, "url": "{{ORIGIN}}/"}}]
    if faqs:
        graph.append({"@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": strip_tags(a)}} for q, a in faqs]})
    ld = json.dumps({"@context": "https://schema.org", "@graph": graph}, indent=1, ensure_ascii=False)
    nav = "".join(f'<a href="{h}">{t}</a>' for h, t in NAV)
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<meta name="robots" content="index, follow">
<meta name="theme-color" content="#0d1b2a">
<meta property="og:type" content="article">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:site_name" content="{SITE}">
<meta property="og:image" content="{{{{ORIGIN}}}}/img/og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="./favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="./styles.css">
<script type="application/ld+json">
{ld}
</script>
<link rel="canonical" href="{url}"><meta property="og:url" content="{url}">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="topbar"><div class="top-inner" style="padding-bottom:10px"><a class="brand" href="./index.html"><span class="brand-mark">RT</span><span>RADIO TECH FIELD PREP</span></a><nav class="main-nav" aria-label="Study pages">{nav}</nav></div></header>
<main class="guide" id="main">
<p class="kicker">{esc(kicker)}</p>
<h1>{esc(h1)}</h1>
<p class="lede">{lede}</p>
{body}
{faq_html(faqs)}
{MORE if more else ""}
</main>
{FOOTER}
{scripts}
  <!-- Cloudflare Web Analytics -->
  <script type="module" src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{{"token": "f214527b45974b1ab347b07a97c5fcac", "send": {{"to": "https://608fieldprep.com/cdn-cgi/rum?"}}}}' crossorigin="anonymous"></script>
  <!-- End Cloudflare Web Analytics -->
</body>
</html>
"""
