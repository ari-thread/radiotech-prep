(function () {
  "use strict";
  const C = 299792458; // speed of light, m/s
  const FT = 0.3048;   // meters per foot
  const fmt = (x, d = 4) => {
    if (!isFinite(x)) return "—";
    const a = Math.abs(x);
    if (a !== 0 && (a >= 1e7 || a < 1e-4)) return x.toExponential(4);
    return Number(x.toPrecision(6)).toLocaleString("en-US", { maximumFractionDigits: d > 6 ? d : 6 });
  };
  const num = id => { const v = parseFloat(document.getElementById(id).value); return isFinite(v) ? v : NaN; };
  const out = (id, text) => { document.getElementById(id).textContent = text; };

  function wavelength() {
    const v = num("wl-value");
    const unit = document.getElementById("wl-unit").value;
    if (!(v > 0)) return out("wl-out", "Enter a frequency or wavelength above zero.");
    let f; // Hz
    if (unit === "mhz") f = v * 1e6;
    else if (unit === "khz") f = v * 1e3;
    else if (unit === "m") f = C / v;
    else f = C / (v * FT);
    const m = C / f;
    out("wl-out", "Frequency " + fmt(f / 1e6) + " MHz · wavelength " + fmt(m) + " m · " + fmt(m / FT) + " ft · half wavelength " + fmt(m / 2) + " m · quarter wavelength " + fmt(m / 4) + " m");
  }

  function dipole() {
    const f = num("dp-freq");
    if (!(f > 0)) return out("dp-out", "Enter a frequency in MHz above zero.");
    const half = C / (f * 1e6) / 2; // meters, free-space half wavelength
    const approxFt = 468 / f;
    out("dp-out", "Free-space half wavelength: " + fmt(half / FT) + " ft (" + fmt(half) + " m). Common practical estimate, 468 / f: " + fmt(approxFt) + " ft (" + fmt(approxFt * FT) + " m), about " + fmt(approxFt / 2) + " ft per side.");
  }

  function ohms() {
    const ids = ["oh-e", "oh-i", "oh-r", "oh-p"];
    const vals = ids.map(id => { const s = document.getElementById(id).value.trim(); return s === "" ? null : parseFloat(s); });
    const known = vals.filter(v => v !== null && isFinite(v));
    if (known.length !== 2) return out("oh-out", "Enter exactly two values.");
    let [E, I, R, P] = vals.map(v => (v !== null && isFinite(v) ? v : null));
    try {
      if (E !== null && I !== null) { if (I === 0) throw "Current cannot be zero to find resistance."; R = E / I; P = E * I; }
      else if (E !== null && R !== null) { if (R === 0) throw "Resistance cannot be zero."; I = E / R; P = E * E / R; }
      else if (E !== null && P !== null) { if (E === 0) throw "Voltage cannot be zero to find current."; I = P / E; R = E * E / P; }
      else if (I !== null && R !== null) { E = I * R; P = I * I * R; }
      else if (I !== null && P !== null) { if (I === 0) throw "Current cannot be zero."; E = P / I; R = P / (I * I); }
      else if (R !== null && P !== null) { if (R < 0 || P < 0) throw "Enter non-negative resistance and power."; E = Math.sqrt(P * R); I = Math.sqrt(P / R); }
    } catch (msg) { return out("oh-out", String(msg)); }
    out("oh-out", "E = " + fmt(E) + " V · I = " + fmt(I) + " A · R = " + fmt(R) + " Ω · P = " + fmt(P) + " W");
  }

  function db() {
    const mode = document.getElementById("db-mode").value;
    const v = num("db-value");
    if (!isFinite(v)) return out("db-out", "Enter a value.");
    if (mode === "ratio") {
      if (!(v > 0)) return out("db-out", "A power ratio must be above zero.");
      return out("db-out", fmt(10 * Math.log10(v)) + " dB");
    }
    if (mode === "db") return out("db-out", "Power ratio " + fmt(Math.pow(10, v / 10)));
    const ref = num("db-ref");
    if (!(v > 0) || !(ref > 0)) return out("db-out", "Both powers must be above zero.");
    out("db-out", fmt(10 * Math.log10(v / ref)) + " dB (" + fmt(v) + " W compared with " + fmt(ref) + " W)");
  }

  const bind = (ids, fn) => ids.forEach(id => { const el = document.getElementById(id); if (el) { el.addEventListener("input", fn); el.addEventListener("change", fn); } });
  bind(["wl-value", "wl-unit"], wavelength);
  bind(["dp-freq"], dipole);
  bind(["oh-e", "oh-i", "oh-r", "oh-p"], ohms);
  bind(["db-mode", "db-value", "db-ref"], db);
  wavelength(); dipole(); ohms(); db();
  window.RT_CALC = { C, FT };
})();
