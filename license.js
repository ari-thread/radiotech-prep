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

  // Static hosting has no backend: this checks only the session ID format.
  function stripeLicense(key, cfg) {
    const p = providerConfig(cfg);
    if (p.provider !== "stripe" || !p.productId) {
      return { ok: false, invalid: true, message: "Stripe checkout is not configured." };
    }
    if (typeof key !== "string" || key.length > 255 || !/^cs_[A-Za-z0-9_]+$/.test(key)) {
      return { ok: false, invalid: true, message: "No valid checkout session was found. Pro was not unlocked." };
    }
    return { ok: true, license: { provider: "stripe", key, productId: String(p.productId), verifiedAt: Date.now() } };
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
      let session = key;
      if (/^https?:\/\//i.test(key)) {
        try { session = new URL(key).searchParams.get("session_id") || ""; }
        catch (_) { session = ""; }
      }
      const result = stripeLicense(session, cfg);
      return result;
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
    if (lic.provider === "stripe" && !stripeLicense(lic.key, cfg).ok) return false;
    return lic.provider === p.provider && !!p.productId && String(lic.productId) === String(p.productId);
  }

  const api = { verify, stripeLicense, storedLicenseValid, safeUrl, providerConfig, demoAllowed, isLocal };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.EPA_LICENSE = api;
})(typeof window !== "undefined" ? window : globalThis);
