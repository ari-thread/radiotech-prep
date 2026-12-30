(function (root) {
  "use strict";

  function isLocal(loc) {
    if (!loc) return false;
    return loc.protocol === "file:" || ["localhost", "127.0.0.1", "[::1]", "::1"].includes(loc.hostname);
  }

  function safeUrl(value) {
    try {
      const u = new URL(value);
      return u.protocol === "https:" ? u.href : "";
    } catch (_) { return ""; }
  }

  function providerConfig(cfg) {
    const provider = ["stripe", "lemonsqueezy"].includes(cfg.provider) ? cfg.provider : "gumroad";
    return { provider, ...(cfg[provider] || {}) };
  }

  function demoAllowed(cfg, loc) {
    return !!(cfg.demo && cfg.demo.enabled && cfg.demo.key && (!cfg.demo.localOnly || isLocal(loc)));
  }

  const LICENSE_API = "https://license.608fieldprep.com";
  const DAY = 86400000;

  function parseSession(value) {
    let key = String(value || "").trim();
    if (/^https?:\/\//i.test(key)) {
      try { key = new URL(key).searchParams.get("session_id") || ""; }
      catch (_) { key = ""; }
    }
    return key;
  }

  function tokenData(token) {
    if (typeof token !== "string" || token.length > 2048) return null;
    const parts = token.split(".");
    if (parts.length !== 3 || parts[0] !== "lic1" || !parts.every((p, i) => i === 0 || /^[A-Za-z0-9_-]+$/.test(p))) return null;
    try {
      const raw = parts[1].replace(/-/g, "+").replace(/_/g, "/");
      const bytes = Uint8Array.from(atob(raw), c => c.charCodeAt(0));
      const data = JSON.parse(new TextDecoder().decode(bytes));
      return data && data.v === 1 && typeof data.product === "string" && typeof data.email === "string" &&
        typeof data.iat === "string" && !Number.isNaN(Date.parse(data.iat)) ? data : null;
    } catch (_) { return null; }
  }

  // The server checks the signature. The browser keeps its verified result so
  // previously unlocked buyers can continue studying without a connection.
  async function licenseRequest(path, payload, cfg, options = {}) {
    const p = providerConfig(cfg);
    const server = cfg.licenseApi || LICENSE_API;
    try {
      const fetchFn = options.fetch || root.fetch.bind(root);
      const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), 20000) : null;
      try {
        const res = await fetchFn(server + path, {
          method: "POST",
          headers: { "Accept": "application/json", "Content-Type": "application/json" },
          body: JSON.stringify(Object.assign({}, payload, { product: String(p.productId || "") })),
          credentials: "omit",
          cache: "no-store",
          signal: controller ? controller.signal : undefined
        });
        let data = null;
        try { data = await res.json(); } catch (_) { /* handled below */ }
        if (res.status === 429) return { ok: false, network: true, message: "Too many attempts. Please wait a little while and try again." };
        if (res.status >= 500 || !data) return { ok: false, network: true, message: "Purchase verification is temporarily unavailable. Please try again shortly." };
        if (!res.ok || !data.ok) {
          return {
            ok: false,
            invalid: res.status === 403 && ["invalid_license", "revoked", "invalid_purchase"].includes(data.code),
            message: typeof data.error === "string" ? data.error : "The purchase could not be verified. Pro was not unlocked."
          };
        }
        const info = tokenData(data.token);
        if (!info || !p.productId || info.product !== String(p.productId) || data.product !== String(p.productId)) {
          return { ok: false, network: true, message: "The license server returned an unexpected response. Try again." };
        }
        return { ok: true, license: { provider: "stripe", token: data.token, productId: String(p.productId), verifiedAt: Date.now() } };
      } finally {
        if (timer) clearTimeout(timer);
      }
    } catch (_) {
      return { ok: false, network: true, message: "Could not reach the license server. Check your connection and try again." };
    }
  }

  function restore(details, cfg, options = {}) {
    const p = providerConfig(cfg);
    if (p.provider !== "stripe" || !p.productId) return Promise.resolve({ ok: false, message: "Stripe checkout is not configured." });
    const payload = { email: String(details.email || "").trim() };
    if (details.session) payload.session_id = parseSession(details.session);
    else payload.last4 = String(details.last4 || "").trim();
    return licenseRequest("/restore", payload, cfg, options);
  }

  function checkLicense(lic, cfg, options = {}) {
    const p = providerConfig(cfg);
    // Upgrade licenses saved before server-side verification, but only after
    // the server confirms the purchase with Stripe.
    if (p.provider === "stripe" && lic && lic.provider === "stripe" && !lic.token &&
        lic.key && String(lic.productId) === String(p.productId)) {
      return verify(lic.key, cfg, options).then(res => {
        if (res.ok) res.license.checkoutCode = lic.key;
        return res;
      });
    }
    if (p.provider !== "stripe") return verify(lic && lic.key, cfg, Object.assign({}, options, { recheck: true }));
    if (!storedLicenseValid(lic, cfg, options.location || root.location)) {
      return Promise.resolve({ ok: false, invalid: true, message: "Restore your purchase to unlock Pro in this browser." });
    }
    return licenseRequest("/check", { token: lic.token }, cfg, options);
  }

  function watch(options) {
    let busy = false;
    let first = true;
    async function check() {
      const lic = options.get();
      const force = first;
      first = false;
      if (busy || !lic || lic.provider === "demo") return;
      const age = Date.now() - Number(lic.verifiedAt || 0);
      const valid = storedLicenseValid(lic, options.cfg, root.location);
      if (!force && valid && age >= 0 && age < DAY) return;
      if (root.navigator && root.navigator.onLine === false && valid) return;
      busy = true;
      try {
        const res = await checkLicense(lic, options.cfg);
        if (options.get() !== lic) return;
        if (res.ok) {
          if (lic.checkoutCode) res.license.checkoutCode = lic.checkoutCode;
          options.set(res.license);
        }
        else if (res.invalid) options.set(null);
      } finally { busy = false; }
    }
    if (root.addEventListener) {
      root.addEventListener("online", check);
      root.addEventListener("pageshow", check);
      if (typeof document !== "undefined" && document.addEventListener) {
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible") check();
        });
      }
    }
    return check();
  }

  async function post(fetchFn, url, params) {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 15000) : null;
    try {
      const res = await fetchFn(url, {
        method: "POST",
        headers: { "Accept": "application/json", "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams(params).toString(),
        signal: controller ? controller.signal : undefined
      });
      let data = null;
      try { data = await res.json(); } catch (_) { /* handled below */ }
      if (!data) throw new Error("The license server returned an unexpected response. Try again.");
      if (res.status >= 500 || res.status === 429) throw new Error("The license server is unavailable. Try again shortly.");
      return { ok: res.ok, data };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function verify(rawKey, cfg, options = {}) {
    const key = String(rawKey || "").trim();
    const loc = options.location || root.location;
    const fetchFn = options.fetch || root.fetch.bind(root);
    if (!key) return { ok: false, message: "Enter your license key." };

    if (demoAllowed(cfg, loc) && key === cfg.demo.key) {
      return { ok: true, license: { provider: "demo", key, verifiedAt: Date.now() } };
    }

    const p = providerConfig(cfg);
    if (p.provider === "stripe") {
      const session = parseSession(key);
      if (!p.productId) return { ok: false, invalid: true, message: "Stripe checkout is not configured." };
      if (session.length > 255 || !/^cs_[A-Za-z0-9_]+$/.test(session)) {
        return { ok: false, invalid: true, message: "No valid checkout session was found. Pro was not unlocked." };
      }
      return licenseRequest("/verify", { session_id: session }, cfg, options);
    }
    try {
      if (p.provider === "gumroad") {
        if (!p.productId) return { ok: false, message: "License verification is not configured yet. The site owner needs to add the Gumroad product ID in config.js." };
        const { ok, data } = await post(fetchFn, "https://api.gumroad.com/v2/licenses/verify", {
          product_id: p.productId,
          license_key: key,
          increment_uses_count: options.recheck ? "false" : "true"
        });
        if (!ok || !data.success) return { ok: false, invalid: true, message: "That license key was not recognized for this product." };
        const purchase = data.purchase || {};
        if (purchase.refunded || purchase.chargebacked || purchase.disputed || purchase.subscription_ended_at || purchase.subscription_failed_at) {
          return { ok: false, invalid: true, message: "This purchase was refunded, disputed, or canceled and no longer unlocks Pro." };
        }
        if (p.maxUses > 0 && Number(data.uses) > p.maxUses) {
          return { ok: false, invalid: true, message: "This license key has reached its activation limit." };
        }
        return { ok: true, license: { provider: "gumroad", key, productId: p.productId, verifiedAt: Date.now() } };
      }

      if (!p.productId || !p.storeId) {
        return { ok: false, message: "License verification is not configured yet. The site owner needs to add the Lemon Squeezy store and product IDs in config.js." };
      }
      const { ok, data } = await post(fetchFn, "https://api.lemonsqueezy.com/v1/licenses/validate", { license_key: key });
      if (!ok || !data.valid) return { ok: false, invalid: true, message: "That license key is invalid or inactive." };
      const meta = data.meta || {};
      if (String(meta.store_id) !== String(p.storeId) || String(meta.product_id) !== String(p.productId)) {
        return { ok: false, invalid: true, message: "This license key belongs to a different product." };
      }
      const lk = data.license_key || {};
      if (["disabled", "expired"].includes(lk.status) || (lk.expires_at && Date.parse(lk.expires_at) <= Date.now())) {
        return { ok: false, invalid: true, message: "This license key has expired or been disabled." };
      }
      return { ok: true, license: { provider: "lemonsqueezy", key, productId: String(p.productId), verifiedAt: Date.now() } };
    } catch (err) {
      return { ok: false, network: true, message: "Could not reach the license server. Check your connection and try again." };
    }
  }

  function storedLicenseValid(lic, cfg, loc) {
    if (!lic || !lic.provider) return false;
    if (lic.provider === "demo") return demoAllowed(cfg, loc) && lic.key === cfg.demo.key;
    const p = providerConfig(cfg);
    if (lic.provider === "stripe") {
      if (!lic.token && lic.key) {
        // Saved before purchases were verified with Stripe. Keep it usable (including
        // while the license server is unreachable) until the server checks it and
        // either replaces it with a signed license or rejects it.
        return typeof lic.key === "string" && lic.key.length <= 255 && /^cs_[A-Za-z0-9_]+$/.test(lic.key) &&
          lic.provider === p.provider && !!p.productId && String(lic.productId) === String(p.productId);
      }
      const info = tokenData(lic.token);
      if (!info || info.product !== String(p.productId || "")) return false;
    }
    return lic.provider === p.provider && !!p.productId && String(lic.productId) === String(p.productId);
  }

  const api = { verify, restore, checkLicense, watch, storedLicenseValid, safeUrl, providerConfig, demoAllowed, isLocal };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.EPA_LICENSE = api;
})(typeof window !== "undefined" ? window : globalThis);
