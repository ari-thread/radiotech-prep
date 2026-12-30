(function () {
  "use strict";
  const Q = window.RT_QUESTIONS;
  const CFG = window.RT_CONFIG;
  const L = window.EPA_LICENSE;
  const STORE = "radiotech-field-prep-v1";
  const BY_ID = Object.fromEntries(Q.map(q => [q.id, q]));
  const GROUPS = CFG.groups;
  const SUBS = CFG.subelements;
  const main = document.getElementById("main");
  const dialog = document.getElementById("unlock");
  const LETTERS = "ABCD";

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function shuffle(a, rng = Math.random) {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // Official exam structure: one question from each of the 35 groups, in pool order.
  function buildExam(rng = Math.random) {
    return GROUPS.map(g => {
      const pool = Q.filter(q => q.group === g);
      return pool[Math.floor(rng() * pool.length)];
    });
  }

  function initialState() { return { version: 1, progress: {}, review: {}, history: [], license: null, session: null }; }
  let storageOK = true;
  let state = initialState();
  try {
    const raw = localStorage.getItem(STORE);
    if (raw) { const d = JSON.parse(raw); if (d && typeof d === "object") state = Object.assign(initialState(), d); }
  } catch (_) { storageOK = false; }
  for (const k of ["progress", "review"]) if (!state[k] || typeof state[k] !== "object" || Array.isArray(state[k])) state[k] = {};
  if (!Array.isArray(state.history)) state.history = [];

  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (_) { storageOK = false; }
  }
  const isPro = () => L.storedLicenseValid(state.license, CFG, window.location);
  const allowed = q => isPro() || !!q.free;

  let toastTimer;
  function toast(msg) {
    const t = document.getElementById("toast");
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
  }

  function record(q, correct, mode) {
    const now = Date.now();
    const p = state.progress[q.id] || { seen: 0, correct: 0, last: false, at: 0 };
    p.seen++; if (correct) p.correct++; p.last = !!correct; p.at = now;
    state.progress[q.id] = p;
    if (!correct) {
      const old = state.review[q.id];
      state.review[q.id] = { misses: old ? old.misses + 1 : 1, added: old ? old.added : now };
    } else if (state.review[q.id] && mode === "review") {
      delete state.review[q.id];
    }
  }

  function updateChrome() {
    const btn = document.getElementById("pro-button");
    btn.textContent = isPro() ? "Pro active" : "Unlock Pro · $" + CFG.price;
    const n = Object.keys(state.review).filter(id => BY_ID[id] && allowed(BY_ID[id])).length;
    document.querySelectorAll(".review-count").forEach(el => { el.hidden = !n; el.textContent = n ? String(n) : ""; });
    document.querySelectorAll("[data-nav]").forEach(b => b.classList.toggle("active", b.dataset.nav === view));
  }

  let view = "home";
  let timer = null;
  function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }

  function go(v) {
    view = v;
    if (location.hash !== "#" + v) history.replaceState(null, "", "#" + v);
    render();
    main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function pageHead(kicker, title, sub) {
    return '<div class="page-head"><p class="kicker">' + esc(kicker) + '</p><h1>' + esc(title) + '</h1>' + (sub ? '<p class="lede">' + sub + '</p>' : "") + '</div>';
  }

  function resumeBanner() {
    const s = state.session;
    if (!s || s.done) return "";
    return '<div class="resume"><div><strong>Session in progress</strong><span>' + esc(s.title) + ' · ' + Object.keys(s.answers).length + ' of ' + s.items.length + ' answered</span></div><button class="btn primary small" data-action="resume">Resume</button></div>';
  }

  function subStats(sub) {
    const list = Q.filter(q => q.section === sub);
    let seen = 0, last = 0;
    for (const q of list) { const p = state.progress[q.id]; if (p) { seen++; if (p.last) last++; } }
    return { total: list.length, seen, last, pct: seen ? Math.round(last / seen * 100) : 0 };
  }

  function bar(value, label) {
    return '<div class="bar" role="progressbar" aria-label="' + esc(label) + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + value + '"><span style="width:' + value + '%"></span></div>';
  }

  function renderHome() {
    const freeCount = Q.filter(q => q.free).length;
    let html = '<section class="hero"><p class="kicker">2026–2030 TECHNICIAN POOL · ELEMENT 2</p><h1>Free ham radio Technician practice test</h1>' +
      '<p class="lede">Practice with the official NCVEC 2026–2030 Technician question pool: all ' + Q.length + ' questions, with the February 19, 2026 errata applied. The real exam has 35 questions, one from each group, and you need 26 correct to pass.</p>' +
      '<div class="actions"><button class="btn primary" data-action="diagnostic">Start free 10-question diagnostic →</button><a class="btn" href="./technician-question-bank.html">Read all ' + Q.length + ' official questions</a></div>' +
      '<p class="fine">No account required. Progress stays on this device. The official pool is published free by the <a href="https://www.ncvec.org/index.php/2026-2030-technician-question-pool" rel="noopener noreferrer" target="_blank">NCVEC Question Pool Committee</a>.</p></section>';
    html += resumeBanner();
    html += '<section class="section"><div class="section-head"><div><p class="kicker">01 / YOUR PROGRESS</p><h2>Progress by subelement</h2></div><p class="muted small-text">Based on your latest answer to each question.</p></div><div class="topic-grid">';
    for (const [k, s] of Object.entries(SUBS)) {
      const st = subStats(k);
      html += '<div class="topic"><div><strong>' + k + ' · ' + esc(s.name) + '</strong><span>' + (st.seen ? st.last + ' of ' + st.seen + ' correct on latest try' : 'Not practiced yet') + '</span></div>' + bar(st.seen ? st.pct : 0, k + " accuracy") + '</div>';
    }
    html += '</div></section>';
    const card = (kicker, title, text, label, attrs) => '<div class="mode"><p class="kicker">' + kicker + '</p><h3>' + title + '</h3><p>' + text + '</p><button class="btn small" ' + attrs + '>' + label + '</button></div>';
    html += '<section class="section"><div class="section-head"><div><p class="kicker">02 / STUDY MODES</p><h2>Choose how to study</h2></div></div><div class="mode-grid">' +
      card("FREE", "10-question diagnostic", "One question from each subelement, T1 through T0. See which areas need work.", "Start diagnostic", 'data-action="diagnostic"') +
      card(isPro() ? "PRO" : freeCount + " FREE", "Subelement practice", "Practice one subelement or one group, with the answer and any explanation shown after each question.", "Choose practice", 'data-nav="practice"') +
      card(isPro() ? "PRO" : "PRO", "35-question exam simulator", "One question from each of the 35 groups, like the real exam. Pass mark: 26 of 35.", "Set up exam", 'data-nav="exam"') +
      card(isPro() ? "PRO" : "FREE FOR FREE QUESTIONS", "Missed-question review", "Questions you missed come back until you answer them correctly in review.", "Review misses", 'data-nav="review"') +
      card(isPro() ? "PRO" : "PRO", "Weak-subelement review", "Ranks subelements by your latest accuracy and builds a set from your weakest ones.", "Find weak areas", 'data-nav="weak"') +
      card(isPro() ? "PRO" : "PRO", "Progress history", "Your recent practice sessions and exam scores.", "View history", 'data-nav="history"') +
      '</div></section>';
    html += '<section class="section"><div class="section-head"><div><p class="kicker">03 / REFERENCE</p><h2>Free tools and guides</h2></div></div><ul class="link-list">' +
      '<li><a href="./technician-band-plan.html">Technician band privileges and band plan</a></li>' +
      '<li><a href="./ham-radio-calculators.html">Ham radio calculators: wavelength, dipole, Ohm\'s law, decibels</a></li>' +
      '<li><a href="./technician-study-guide.html">Technician study guide</a></li>' +
      '<li><a href="./fcc-part-97-rules-summary.html">FCC Part 97 rules summary</a></li>' +
      '<li><a href="./2026-2030-pool-changes.html">The 2026–2030 pool and its errata</a></li></ul></section>';
    html += '<section class="section pricing" id="pricing"><div class="section-head"><div><p class="kicker">ACCESS</p><h2>Start free. Pay once for the rest.</h2></div></div><div class="price-grid">' +
      '<div class="price-card"><p class="kicker">FREE</p><h3>$0</h3><ul><li>10-question diagnostic across all ten subelements</li><li>' + freeCount + ' practice questions, four from each of the 35 groups</li><li>Review for missed free questions</li><li>All ' + Q.length + ' official questions and answers on the question bank page</li><li>Band plan, calculators, and study guides</li></ul><button class="btn wide" data-action="diagnostic">Take the diagnostic</button></div>' +
      '<div class="price-card featured"><p class="kicker">RADIO TECH PRO · ONE-TIME PURCHASE</p><h3>$' + CFG.price + ' <small>once, no subscription</small></h3><ul><li>All ' + Q.length + ' questions in the interactive practice app</li><li>Unlimited 35-question exam simulations with the 26-of-35 pass mark</li><li>Full missed-question review and weak-subelement review</li><li>Progress history</li></ul>' +
      (isPro() ? '<button class="btn wide" data-action="unlock">Manage Pro access</button>' : '<button class="btn primary wide" data-action="unlock">Unlock Radio Tech Pro</button>') +
      '<p class="fine"><a href="./unlock.html#restore">Already purchased? Restore Pro</a></p></div></div>' +
      '<p class="fine">Pro pays for the practice tools. The official questions themselves are published free by the NCVEC.</p></section>';
    html += '<div class="danger-zone"><button class="btn ghost small" data-action="reset">Reset study progress</button></div>';
    return html;
  }

  function renderPractice() {
    const freeCount = Q.filter(q => q.free).length;
    let html = pageHead("PRACTICE", "Subelement practice", "Pick a subelement or a single group. After each answer you see the official answer and, where one has been checked, a short explanation.") + resumeBanner();
    if (!isPro()) html += '<p class="notice">Free practice includes ' + freeCount + ' questions, four from each group. <button class="link" data-action="unlock">Unlock all ' + Q.length + ' in the app</button>, or <a href="./technician-question-bank.html">read every official question free</a>.</p>';
    html += '<div class="practice-list">';
    for (const [k, s] of Object.entries(SUBS)) {
      const list = Q.filter(q => q.section === k);
      const avail = list.filter(allowed).length;
      html += '<div class="practice-row"><div><strong>' + k + ' · ' + esc(s.name) + '</strong><span>' + avail + ' of ' + list.length + ' available · ' + s.exam + ' on the exam</span></div><div class="row-actions"><button class="btn small" data-action="practice" data-scope="' + k + '">Practice ' + k + '</button></div><div class="group-links">' +
        GROUPS.filter(g => g.startsWith(k)).map(g => '<button class="chip" data-action="practice" data-scope="' + g + '">' + g + '</button>').join("") + '</div></div>';
    }
    html += '<div class="practice-row"><div><strong>All subelements</strong><span>Mixed practice</span></div><div class="row-actions"><button class="btn small" data-action="practice" data-scope="all">Practice all</button></div></div></div>';
    return html;
  }

  function renderExamSetup() {
    let html = pageHead("SIMULATOR", "35-question exam simulator", "Draws one question at random from each of the 35 groups (T1A through T0C), in pool order, the way the official pool is structured. You pass with 26 correct, the minimum in 47 CFR § 97.503. Answers and explanations appear after you submit.");
    html += resumeBanner();
    if (isPro()) html += '<div class="panel"><label class="check"><input type="checkbox" id="shuffle-choices"> Shuffle answer choices (the official correct answer stays correct)</label><div class="actions"><button class="btn primary" data-action="start-exam">Start exam simulation</button></div></div>';
    else html += '<div class="panel"><h2>Exam simulations are part of Radio Tech Pro</h2><p>Pro unlocks unlimited 35-question simulations and all ' + Q.length + ' questions in the app. The free diagnostic and free practice questions remain available.</p><button class="btn primary" data-action="unlock">Unlock exam simulations · $' + CFG.price + '</button></div>';
    const exams = state.history.filter(h => h.mode === "exam");
    if (exams.length) {
      html += '<section class="section"><h2>Recent simulations</h2><ul>' + exams.slice(-8).reverse().map(h => '<li>' + esc(new Date(h.at).toLocaleString()) + ': ' + h.correct + ' of ' + h.total + (h.correct >= CFG.passCount ? ' (pass)' : ' (below 26)') + '</li>').join("") + '</ul></section>';
    }
    return html;
  }

  function renderReview() {
    let html = pageHead("REVIEW", "Missed-question review", "A question joins this list when you miss it. Answer it correctly in review to clear it.");
    const ids = Object.keys(state.review).filter(id => BY_ID[id]);
    const accessible = ids.filter(id => allowed(BY_ID[id]));
    if (!ids.length) html += '<div class="panel"><p>No missed questions right now.</p></div>';
    else {
      if (accessible.length) html += '<div class="actions"><button class="btn primary" data-action="start-review">Review ' + accessible.length + ' question' + (accessible.length === 1 ? "" : "s") + '</button></div>';
      const locked = ids.length - accessible.length;
      if (locked) html += '<p class="notice">' + locked + ' missed question' + (locked === 1 ? " is" : "s are") + ' in the Pro bank. <button class="link" data-action="unlock">Unlock full review</button></p>';
      html += '<div class="review-list">' + ids.map(id => {
        const q = BY_ID[id];
        return '<div class="review-row"><div><span class="kicker">' + esc(q.id) + ' · ' + esc(q.topic) + '</span><p>' + (allowed(q) ? esc(q.question) : "Pro question") + '</p></div><div class="review-meta"><small>Missed ' + state.review[id].misses + '×</small></div></div>';
      }).join("") + '</div>';
    }
    return html;
  }

  function renderWeak() {
    let html = pageHead("WEAK AREAS", "Weak-subelement review", "Subelements ranked by your latest accuracy. The review set draws from your weakest subelements.");
    if (!isPro()) return html + '<div class="panel"><h2>Weak-subelement review is part of Radio Tech Pro</h2><p>Pro unlocks the full question bank in the app, exam simulations, and a review set built from your weakest subelements.</p><button class="btn primary" data-action="unlock">Unlock Radio Tech Pro · $' + CFG.price + '</button></div>';
    const rows = Object.keys(SUBS).map(k => Object.assign({ k }, subStats(k))).sort((a, b) => (a.seen ? a.pct : 101) - (b.seen ? b.pct : 101) || b.seen - a.seen);
    html += '<div class="topic-grid">' + rows.map(r => '<div class="topic"><div><strong>' + r.k + ' · ' + esc(SUBS[r.k].name) + '</strong><span>' + (r.seen ? r.last + ' of ' + r.seen + ' correct on latest try' : 'Not practiced yet') + '</span></div>' + bar(r.seen ? r.pct : 0, r.k) + '</div>').join("") + '</div>';
    html += '<div class="actions"><button class="btn primary" data-action="start-weak">Start weak-area set (15 questions)</button></div>';
    return html;
  }

  function renderHistory() {
    let html = pageHead("HISTORY", "Progress history", "Your recent sessions on this device.");
    if (!isPro()) return html + '<div class="panel"><h2>Progress history is part of Radio Tech Pro</h2><button class="btn primary" data-action="unlock">Unlock Radio Tech Pro · $' + CFG.price + '</button></div>';
    if (!state.history.length) return html + '<div class="panel"><p>No finished sessions yet.</p></div>';
    return html + '<div class="table-wrap"><table class="keep-table"><thead><tr><th>Date</th><th>Session</th><th>Score</th></tr></thead><tbody>' +
      state.history.slice(-40).reverse().map(h => '<tr><td>' + esc(new Date(h.at).toLocaleString()) + '</td><td>' + esc(h.title) + '</td><td>' + h.correct + ' / ' + h.total + '</td></tr>').join("") + '</tbody></table></div>';
  }

  function figureHtml(q) {
    if (!q.figure) return "";
    const n = q.figure.replace("T-", "");
    return '<figure class="pool-figure"><a href="./img/figure-t' + n + '.jpg" target="_blank" rel="noopener"><img src="./img/figure-t' + n + '.jpg" alt="Official NCVEC Figure ' + q.figure + ' from the Technician question pool" loading="lazy"></a><figcaption>Figure ' + q.figure + ' (official NCVEC pool figure). Tap to open full size.</figcaption></figure>';
  }

  function explanationHtml(q) {
    const official = q.choices[q.answerIndex];
    let h = '<p><strong>Official answer: ' + LETTERS[q.answerIndex] + '. ' + esc(official) + '</strong></p>';
    if (q.explanation) h += '<p>' + esc(q.explanation) + '</p>';
    if (q.citation) h += '<p class="small-text muted">Pool reference: ' + esc(q.citation) + '</p>';
    if (!q.explanation) h += '<p class="small-text muted">A checked explanation is not available for this question yet, so only the official answer is shown.</p>';
    return h;
  }

  function renderSession() {
    const s = state.session;
    const item = s.items[s.index];
    const q = BY_ID[item.id];
    const order = item.order;
    const answered = s.answers[s.index];
    const showFeedback = s.mode !== "exam" && answered !== undefined;
    let html = '<div class="session-head"><div><p class="kicker">' + esc(s.title) + '</p><p class="small-text muted">Question ' + (s.index + 1) + ' of ' + s.items.length + ' · ' + esc(q.id) + '</p></div>' +
      (s.mode === "exam" ? '<div class="timer" id="timer" aria-live="off"></div>' : "") + '</div>';
    html += bar(Math.round(Object.keys(s.answers).length / s.items.length * 100), "Session progress");
    html += '<section class="question-card"><h1 class="question-text">' + esc(q.question) + '</h1>' + figureHtml(q);
    html += '<div class="choices" role="group" aria-label="Answer choices">' + order.map((ci, pos) => {
      let cls = "choice";
      if (answered === ci) cls += " selected";
      if (showFeedback) {
        if (ci === q.answerIndex) cls += " correct";
        else if (answered === ci) cls += " wrong";
      }
      return '<button class="' + cls + '" data-action="answer" data-choice="' + ci + '"' + (showFeedback ? " disabled" : "") + ' aria-pressed="' + (answered === ci) + '"><span class="letter">' + LETTERS[pos] + '</span><span>' + esc(q.choices[ci]) + '</span></button>';
    }).join("") + '</div>';
    if (showFeedback) {
      const ok = answered === q.answerIndex;
      html += '<div class="feedback ' + (ok ? "good" : "bad") + '" role="status"><p class="kicker">' + (ok ? "CORRECT" : "NOT QUITE") + '</p>' + explanationHtml(q) + '</div>';
    }
    html += '</section><div class="session-nav">';
    html += '<button class="btn" data-action="prev"' + (s.index === 0 ? " disabled" : "") + '>Previous</button>';
    if (s.mode === "exam") html += '<button class="btn" data-action="flag" aria-pressed="' + !!s.flags[s.index] + '">' + (s.flags[s.index] ? "Unflag" : "Flag") + '</button>';
    if (s.index < s.items.length - 1) html += '<button class="btn primary" data-action="next">Next</button>';
    html += '<button class="btn ' + (s.index === s.items.length - 1 ? "primary" : "") + '" data-action="finish">' + (s.mode === "exam" ? "Submit exam" : "Finish") + '</button></div>';
    if (s.mode === "exam") {
      html += '<div class="qnav" aria-label="Question navigator">' + s.items.map((_, i) => '<button class="qdot' + (s.answers[i] !== undefined ? " answered" : "") + (s.flags[i] ? " flagged" : "") + (i === s.index ? " current" : "") + '" data-action="jump" data-index="' + i + '" aria-label="Question ' + (i + 1) + '">' + (i + 1) + '</button>').join("") + '</div>';
    }
    html += '<p class="fine"><button class="link" data-action="quit">Leave session (progress is saved)</button></p>';
    return html;
  }

  function renderResults() {
    const s = state.session;
    let correct = 0;
    const perSub = {};
    s.items.forEach((item, i) => {
      const q = BY_ID[item.id];
      perSub[q.section] = perSub[q.section] || { total: 0, correct: 0 };
      perSub[q.section].total++;
      if (s.answers[i] === q.answerIndex) { correct++; perSub[q.section].correct++; }
    });
    let html = pageHead("RESULTS", s.title, "");
    if (s.mode === "exam") {
      const pass = correct >= CFG.passCount;
      html += '<div class="result-banner ' + (pass ? "good" : "bad") + '"><strong>' + correct + ' of ' + s.items.length + '</strong><span>' + (pass ? "Pass. The minimum passing score is 26 of 35." : "Below the passing score of 26 of 35.") + '</span></div>';
    } else {
      html += '<div class="result-banner"><strong>' + correct + ' of ' + s.items.length + '</strong><span>correct</span></div>';
    }
    html += '<div class="table-wrap"><table class="keep-table"><thead><tr><th>Subelement</th><th>Correct</th></tr></thead><tbody>' + Object.entries(perSub).map(([k, v]) => '<tr><td>' + k + ' · ' + esc(SUBS[k].name) + '</td><td>' + v.correct + ' / ' + v.total + '</td></tr>').join("") + '</tbody></table></div>';
    html += '<div class="actions"><button class="btn primary" data-action="close-results">Back to dashboard</button>' + (s.mode === "exam" && isPro() ? '<button class="btn" data-action="start-exam">New simulation</button>' : "") + '</div>';
    html += '<section class="section"><h2>Review answers</h2>' + s.items.map((item, i) => {
      const q = BY_ID[item.id];
      const a = s.answers[i];
      const ok = a === q.answerIndex;
      return '<article class="practice-q result-q"><p class="kicker">' + (i + 1) + ' · ' + esc(q.id) + ' · ' + (a === undefined ? "NOT ANSWERED" : ok ? "CORRECT" : "INCORRECT") + '</p><p><strong>' + esc(q.question) + '</strong></p>' + figureHtml(q) +
        (a !== undefined && !ok ? '<p>Your answer: ' + esc(q.choices[a]) + '</p>' : "") + explanationHtml(q) + '</article>';
    }).join("") + '</section>';
    return html;
  }

  function render() {
    stopTimer();
    let html;
    const s = state.session;
    if (view === "session" && s && !s.done) html = renderSession();
    else if (view === "results" && s && s.done) html = renderResults();
    else if (view === "practice") html = renderPractice();
    else if (view === "exam") html = renderExamSetup();
    else if (view === "review") html = renderReview();
    else if (view === "weak") html = renderWeak();
    else if (view === "history") html = renderHistory();
    else { view = "home"; html = renderHome(); }
    main.innerHTML = html;
    updateChrome();
    if (view === "session" && s && s.mode === "exam") startTimer();
  }

  function startTimer() {
    const s = state.session;
    const tick = () => {
      const el = document.getElementById("timer");
      if (!el) return;
      const sec = Math.floor((Date.now() - s.started) / 1000);
      el.textContent = "Time " + Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0");
    };
    tick();
    timer = setInterval(tick, 1000);
  }

  function makeItem(q, shuffleChoices) {
    return { id: q.id, order: shuffleChoices ? shuffle([0, 1, 2, 3]) : [0, 1, 2, 3] };
  }

  function startSession(mode, title, questions, shuffleChoices) {
    if (state.session && !state.session.done && Object.keys(state.session.answers).length && !window.confirm("You have a session in progress. Discard it and start a new one?")) return;
    state.session = { mode, title, items: questions.map(q => makeItem(q, shuffleChoices)), index: 0, answers: {}, flags: {}, started: Date.now(), done: false, recorded: {} };
    save();
    go("session");
  }

  function finishSession() {
    const s = state.session;
    if (s.mode === "exam") {
      const unanswered = s.items.length - Object.keys(s.answers).length;
      if (unanswered && !window.confirm(unanswered + " question" + (unanswered === 1 ? " is" : "s are") + " unanswered. Submit anyway?")) return;
    }
    // Practice modes record as you answer; exam records at submit.
    if (s.mode === "exam") {
      s.items.forEach((item, i) => record(BY_ID[item.id], s.answers[i] === BY_ID[item.id].answerIndex, "exam"));
    }
    let correct = 0;
    s.items.forEach((item, i) => { if (s.answers[i] === BY_ID[item.id].answerIndex) correct++; });
    s.done = true;
    state.history.push({ at: Date.now(), mode: s.mode, title: s.title, correct, total: s.items.length });
    if (state.history.length > 100) state.history = state.history.slice(-100);
    save();
    go("results");
  }

  function openUnlock() {
    const checkout = L.safeUrl(CFG.stripe.checkoutUrl);
    const body = document.getElementById("unlock-body");
    if (isPro()) {
      body.innerHTML = '<p class="kicker">RADIO TECH PRO ACTIVE</p><h2 id="unlock-title">Radio Tech Pro is unlocked</h2><p>Your access is saved in this browser.</p><div class="actions"><button class="btn primary" data-action="close-unlock">Continue studying</button><button class="btn" data-action="deactivate">Remove access from this browser</button></div>';
    } else {
      body.innerHTML = '<p class="kicker">RADIO TECH PRO · ONE-TIME PURCHASE</p><h2 id="unlock-title">Unlock the full Technician prep</h2>' +
        '<p class="unlock-price">$' + CFG.price + ' <small>one payment · no subscription</small></p><ul><li>All ' + Q.length + ' questions in the interactive practice app</li><li>Unlimited 35-question exam simulations</li><li>Missed-question and weak-subelement review</li><li>Progress history</li></ul>' +
        (checkout ? '<a class="btn primary wide" href="' + esc(checkout) + '">Buy Radio Tech Pro for $' + CFG.price + ' →</a>' : '<div class="notice">Checkout is not available yet.</div>') +
        '<a class="btn wide restore-link" href="./unlock.html#restore">Already purchased? Restore purchase on this device</a>' + '<p class="fine">The official questions are published free by the NCVEC.</p>';
    }
    if (!dialog.open) dialog.showModal();
  }

  document.querySelector(".skip").addEventListener("click", e => { e.preventDefault(); main.focus(); });

  document.addEventListener("click", e => {
    const t = e.target.closest("button, a[data-action], [data-nav]");
    if (!t) return;
    const d = t.dataset;
    if (d.nav && t.tagName === "BUTTON") { e.preventDefault(); go(d.nav); return; }
    const a = d.action;
    if (!a) return;
    const s = state.session;
    switch (a) {
      case "diagnostic": {
        const picks = Object.keys(SUBS).map(k => { const pool = Q.filter(q => q.section === k && q.free); return pool[Math.floor(Math.random() * pool.length)]; });
        startSession("diagnostic", "10-question diagnostic", picks, false);
        break;
      }
      case "practice": {
        const scope = d.scope;
        let list = Q.filter(q => scope === "all" || q.section === scope || q.group === scope).filter(allowed);
        list = shuffle(list).slice(0, 20);
        if (!list.length) { toast("No questions available."); break; }
        startSession("practice", (scope === "all" ? "All subelements" : scope) + " practice", list, false);
        break;
      }
      case "start-exam": {
        if (!isPro()) { openUnlock(); break; }
        const sh = document.getElementById("shuffle-choices");
        const shuffleChoices = sh ? sh.checked : !!(s && s.shuffleChoices);
        if (dialog.open) dialog.close();
        startSession("exam", "35-question exam simulation", buildExam(), shuffleChoices);
        if (state.session && state.session.mode === "exam") state.session.shuffleChoices = shuffleChoices;
        save();
        break;
      }
      case "start-review": {
        const list = Object.keys(state.review).filter(id => BY_ID[id] && allowed(BY_ID[id])).map(id => BY_ID[id]);
        if (list.length) startSession("review", "Missed-question review", shuffle(list), false);
        break;
      }
      case "start-weak": {
        if (!isPro()) { openUnlock(); break; }
        const ranked = Object.keys(SUBS).map(k => Object.assign({ k }, subStats(k))).sort((a, b) => (a.seen ? a.pct : -1) - (b.seen ? b.pct : -1));
        const weak = ranked.slice(0, 3).map(r => r.k);
        const list = shuffle(Q.filter(q => weak.includes(q.section))).slice(0, 15);
        startSession("weak", "Weak-subelement review (" + weak.join(", ") + ")", list, false);
        break;
      }
      case "answer": {
        if (!s || s.done) break;
        const item = s.items[s.index];
        const q = BY_ID[item.id];
        if (s.mode !== "exam" && s.answers[s.index] !== undefined) break;
        const ci = Number(d.choice);
        s.answers[s.index] = ci;
        if (s.mode !== "exam") record(q, ci === q.answerIndex, s.mode);
        save(); render();
        break;
      }
      case "next": if (s && s.index < s.items.length - 1) { s.index++; save(); render(); window.scrollTo(0, 0); } break;
      case "prev": if (s && s.index > 0) { s.index--; save(); render(); window.scrollTo(0, 0); } break;
      case "jump": if (s) { s.index = Number(d.index); save(); render(); window.scrollTo(0, 0); } break;
      case "flag": if (s) { s.flags[s.index] = !s.flags[s.index]; save(); render(); } break;
      case "finish": if (s) finishSession(); break;
      case "quit": go("home"); break;
      case "resume": go("session"); break;
      case "close-results": state.session = null; save(); go("home"); break;
      case "unlock": {
        const checkout = L.safeUrl(CFG.stripe.checkoutUrl);
        // Open the Pro screen so returning buyers can restore instead of paying again.
        openUnlock();
        break;
      }
      case "close-unlock": dialog.close(); break;
      case "deactivate":
        state.license = null;
        if (state.session && state.session.items.some(i => !BY_ID[i.id].free)) state.session = null;
        save(); dialog.close(); render(); toast("Pro access removed from this browser.");
        break;
      case "reset":
        if (window.confirm("Reset all study progress, history, and missed questions? Your Pro access will remain active.")) {
          const lic = state.license; state = initialState(); state.license = lic; save(); render(); toast("Study progress reset.");
        }
        break;
    }
  });

  window.addEventListener("hashchange", () => {
    const v = location.hash.replace("#", "");
    if (["home", "practice", "exam", "review", "weak", "history"].includes(v)) { view = v; render(); }
  });

  const initial = location.hash.replace("#", "");
  if (state.session && !state.session.done && initial === "session") view = "session";
  else if (["practice", "exam", "review", "weak", "history"].includes(initial)) view = initial;
  render();


  // Recheck purchased licenses at most once a day when online. Keep offline access
  // if the network is unavailable; remove access only if the server rejects it.
  L.watch({
    cfg: CFG,
    get: () => state.license,
    set: lic => {
      const wasPro = isPro();
      state.license = lic;
      if (!lic && state.session && state.session.items.some(i => !BY_ID[i] || !BY_ID[i].free)) state.session = null;
      save();
      if (wasPro !== isPro()) {
        if (!isPro() && view === 'session' && !state.session) go('home');
        else render();
      }
    }
  });
  window.RT_APP = { buildExam, isPro };
})();
