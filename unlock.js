(function () {
  "use strict";
  const L = window.EPA_LICENSE;
  const C = { initialState: () => ({ version: 1, progress: {}, review: {}, history: [], license: null, session: null }) };
  const $ = id => document.getElementById(id);
  const CFG = window.RT_CONFIG;
  const name = document.querySelector("main").dataset.productName;
  const STORE = document.querySelector("main").dataset.store;
  const heading = $("unlock-heading");
  const status = $("unlock-status");
  const section = $("session-section");
  const input = $("restore-code");
  const buy = $("buy-link");
  const email = $("restore-email");
  const last4 = $("restore-last4");
  const codeEmail = $("restore-code-email");
  let busy = false;
  let currentCode = "";

  function readState() {
    const raw = localStorage.getItem(STORE);
    if (!raw) return C.initialState();
    const data = JSON.parse(raw);
    if (!data || typeof data !== "object" || Array.isArray(data)) return C.initialState();
    return data;
  }

  function existing() {
    try { return readState().license || null; } catch (_) { return null; }
  }

  function display(lic, message) {
    const active = L.storedLicenseValid(lic, CFG, location);
    heading.textContent = active ? name + " is unlocked" : "Unlock " + name;
    status.textContent = message || (active ? "Your " + name + " access is saved in this browser. To study on another device, open this page there and use the restore form below." :
      "Return here from Stripe after purchasing " + name + ", or restore a previous purchase below.");
    section.hidden = false;
    const p = L.providerConfig(CFG);
    const checkout = L.safeUrl(p.checkoutUrl);
    buy.hidden = active || !checkout;
    if (checkout) buy.href = checkout;
    buy.textContent = "Buy " + name + " for $" + CFG.price;
    const code = currentCode || (active && lic.checkoutCode) || "";
    $("saved-code-section").hidden = !(active && code);
    $("saved-code").value = active && code ? code : "";
  }

  function setBusy(value) {
    busy = value;
    for (const id of ["restore-button", "restore-email-button", "retry-button"]) $(id).disabled = value;
  }

  async function activate(request, code) {
    if (busy) return;
    setBusy(true);
    status.textContent = "Checking your purchase with Stripe…";
    try {
      const res = await request();
      if (!res.ok) {
        display(existing(), res.message);
        return false;
      }
      try {
        const data = readState();
        const lic = Object.assign({}, res.license);
        if (code) lic.checkoutCode = code;

        data.license = lic;
        localStorage.setItem(STORE, JSON.stringify(data));
        currentCode = code || "";
        if (code) $("saved-code-details").open = true;
        display(data.license, "Thank you. " + name + " is now unlocked in this browser.");
        $("retry-section").hidden = true;
        try {
          const url = new URL(location.href);
          url.searchParams.delete("session_id");
          history.replaceState(null, "", url.pathname + url.search + url.hash);
        } catch (_) { /* activation already saved */ }
        return true;
      } catch (_) {
        display(null, "This browser could not save your Pro access. Enable browser storage and try again.");
        $("retry-section").hidden = false;
        return false;
      }
    } finally {
      setBusy(false);
    }
  }

  function parseCode(value) {
    let code = String(value || "").trim();
    if (/^https?:\/\//i.test(code)) {
      try { code = new URL(code).searchParams.get("session_id") || ""; }
      catch (_) { code = ""; }
    }
    return code;
  }

  $("email-restore-form").addEventListener("submit", async e => {
    e.preventDefault();
    const ok = await activate(() => L.restore({ email: email.value, last4: last4.value }, CFG));
    if (ok) { last4.value = ""; email.value = ""; }
  });

  $("restore-form").addEventListener("submit", async e => {
    e.preventDefault();
    const value = input.value.trim();
    const cfg = CFG;
    if (L.demoAllowed && L.demoAllowed(cfg, location) && value === cfg.demo.key) {
      await activate(() => L.verify(value, CFG));
      return;
    }
    const code = parseCode(value);
    const ok = await activate(() => L.restore({ email: codeEmail.value, session: code || "invalid" }, CFG), code && /^cs_/.test(code) ? code : "");
    if (ok) { input.value = ""; codeEmail.value = ""; }
  });

  const params = new URLSearchParams(location.search);
  if (params.has("session_id")) {
    const id = params.get("session_id");
    if (id && id.length <= 255 && /^cs_[A-Za-z0-9_]+$/.test(id) && (!CFG.provider || CFG.provider === "stripe")) {
      display(existing(), "Checking your purchase with Stripe…");
      let lastResult = null;
      const run = async () => {
        const ok = await activate(async () => {
          lastResult = await L.verify(id, CFG);
          if ($("retry-section")) $("retry-section").hidden = !(lastResult && lastResult.network);
          return lastResult;
        }, id);
        $("retry-button").onclick = run;
      };
      run();
    } else {
      display(existing(), "No valid checkout session was found. This link did not unlock " + name + ".");
    }
  } else {
    const lic = existing();
    if (lic && lic.provider === "stripe" && !lic.token) {
      display(lic, "Checking your saved purchase with Stripe…");
      L.checkLicense(lic, CFG).then(res => {
        if (busy) return;
        try {
          const data = readState();
          if (!data.license || data.license.token || data.license.key !== lic.key) return;
          if (res.ok) {
            data.license = res.license;
            localStorage.setItem(STORE, JSON.stringify(data));
            display(data.license);
          } else {
            if (res.invalid) {
              data.license = null;
              localStorage.setItem(STORE, JSON.stringify(data));
            }
            display(data.license, "Purchases are now verified with Stripe. Restore your purchase below to unlock " + name + " in this browser.");
          }
        } catch (_) {
          display(null, "This browser could not save your Pro access. Enable browser storage and try again.");
        }
      });
    } else {
      display(lic);
    }
    if (lic && lic.provider === "stripe" && lic.token && L.storedLicenseValid(lic, CFG, location) &&
        (Date.now() - Number(lic.verifiedAt || 0) >= 86400000 || Date.now() < Number(lic.verifiedAt || 0))) {
      L.checkLicense(lic, CFG).then(res => {
        if (busy) return;
        try {
          const data = readState();
          if (!data.license || data.license.token !== lic.token) return;
          if (res.ok) {
            data.license = Object.assign({}, res.license, lic.checkoutCode ? { checkoutCode: lic.checkoutCode } : {});
            localStorage.setItem(STORE, JSON.stringify(data));
            display(data.license);
          } else if (res.invalid) {
            data.license = null;
            localStorage.setItem(STORE, JSON.stringify(data));
            display(null, res.message);
          }
        } catch (_) { /* keep current display */ }
      });
    }
  }

  if (L.demoAllowed && L.demoAllowed(CFG, location)) $("demo-note").hidden = false;
})();
