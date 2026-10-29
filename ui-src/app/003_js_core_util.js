  // src/js/core/util.js
  var $ = (s, r = document) => r.querySelector(s);
  var esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  var trFold = (s) => String(s ?? "").replace(/İ/g, "i").replace(/I/g, "i").replace(/ı/g, "i").toLowerCase().replace(/ç/g, "c").replace(/ğ/g, "g").replace(/ö/g, "o").replace(/ş/g, "s").replace(/ü/g, "u");
  var p2 = (n) => String(n).padStart(2, "0");
  var todayIso = () => {
    const d = /* @__PURE__ */ new Date();
    return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  };
  var nowStamp = () => {
    const d = /* @__PURE__ */ new Date();
    return `${todayIso()} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
  };
  var fileStamp = () => nowStamp().replace(/[-:]/g, "").replace(" ", "_");
  var utcMs = (s) => {
    const [y, m, d] = s.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  var addDays = (iso, n) => {
    const t = new Date(utcMs(iso) + n * 864e5);
    return `${t.getUTCFullYear()}-${p2(t.getUTCMonth() + 1)}-${p2(t.getUTCDate())}`;
  };
  var daysBetween = (a, b) => Math.round((utcMs(b) - utcMs(a)) / 864e5);
  var validYmd = (y, m, d) => {
    if (m < 1 || m > 12 || d < 1 || d > 31 || y < 1800 || y > 2200) return false;
    const t = new Date(Date.UTC(y, m - 1, d));
    return t.getUTCMonth() === m - 1;
  };
  var ymd = (y, m, d) => validYmd(+y, +m, +d) ? `${y}-${p2(m)}-${p2(d)}` : "";
  function toIso(v) {
    if (v == null || v === "") return "";
    if (v instanceof Date) return isNaN(v) ? "" : ymd(v.getUTCFullYear(), v.getUTCMonth() + 1, v.getUTCDate());
    const fromSerial = (n) => {
      if (n < 1e3 || n > 8e4) return "";
      const t = new Date(Date.UTC(1899, 11, 30) + Math.round(n) * 864e5);
      return ymd(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
    };
    if (typeof v === "number") return fromSerial(v);
    const s = String(v).trim();
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/.exec(s);
    if (m) return ymd(m[1], m[2], m[3]);
    m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(s);
    if (m) return ymd(m[3], m[2], m[1]);
    if (/^\d{4,6}(\.\d+)?$/.test(s)) return fromSerial(parseFloat(s));
    return "";
  }
  var fmtDate = (iso) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || "");
    return m ? `${m[3]}.${m[2]}.${m[1]}` : iso ? String(iso) : "";
  };
  var debounce = (fn, ms) => {
    let t;
    return (...a) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...a), ms);
    };
  };
  var tick = () => new Promise((r) => {
    const c = new MessageChannel();
    c.port1.onmessage = () => {
      c.port1.close();
      r();
    };
    c.port2.postMessage(0);
  });
  function download(blob, name) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4e3);
  }
  var fmtBytes = (n) => n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";
  var b64ToBytes = (b642) => {
    const bin = atob(b642);
    const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
  };
  function phoneDigits(v) {
    let d = String(v ?? "").replace(/\D/g, "");
    if (d.startsWith("0090")) d = d.slice(4);
    while (d.length > 10 && d.startsWith("90")) d = d.slice(2);
    while (d.startsWith("0")) d = d.slice(1);
    return d;
  }
  function phonePartial(d) {
    d = d.slice(0, 10);
    if (!d) return "";
    let o = "+90 (" + d.slice(0, 3);
    if (d.length > 3) o += ") " + d.slice(3, 6);
    if (d.length > 6) o += " " + d.slice(6, 8);
    if (d.length > 8) o += " " + d.slice(8, 10);
    return o;
  }
  var phoneFromInput = (raw) => phoneDigits(String(raw ?? "").replace(/^\s*\+\s*90/, "")).slice(0, 10);
  var phoneOk = (v) => {
    const d = phoneDigits(v);
    return d.length === 10 && d[0] === "5";
  };
  function fmtPhone(v) {
    if (v == null || v === "") return "";
    const d = phoneDigits(v);
    return d.length === 10 && d[0] === "5" ? phonePartial(d) : String(v);
  }
  var titleTr = (s) => String(s ?? "").replace(/\s+/g, " ").trim().toLocaleLowerCase("tr").replace(/(^|[\s\-'’.])(\p{L})/gu, (m, a, b) => a + b.toLocaleUpperCase("tr"));
  var NAME_RE = /^\p{L}[\p{L}\s.'’-]*$/u;
  var stripNameChars = (s) => String(s ?? "").replace(/[^\p{L}\s.'’-]/gu, "").replace(/^[\s.'’-]+/, "");
  var addYears = (iso, n) => {
    const [y, m, d] = iso.split("-").map(Number);
    const t = new Date(Date.UTC(y + n, m - 1, d));
    if (t.getUTCMonth() !== m - 1) t.setUTCDate(0);
    return `${t.getUTCFullYear()}-${p2(t.getUTCMonth() + 1)}-${p2(t.getUTCDate())}`;
  };

