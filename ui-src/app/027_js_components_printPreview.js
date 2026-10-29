  // src/js/components/printPreview.js
  var W2 = { p: 794, l: 1123 };
  var PAGE_H = { p: 1017, l: 703 };
  function previewOutput({ title, html, landscape = false, confirmLabel = "Yazdır / PDF", onConfirm = null, note = "" }) {
    const o = landscape || /@page\{size:A4 landscape/.test(html) ? "l" : "p", w = W2[o];
    const m = openModal({
      title: "Çıktı ön izleme — " + esc(title),
      width: 1180,
      cls: "modal-pv",
      content: `<div class="pvbar ft-form"><span class="muted sm" id="pvInfo">Hazırlanıyor…</span><div class="grow"></div>
      <button class="btn btn-sm" data-pv="-" type="button" aria-label="Uzaklaştır">−</button>
      <select class="sel ft-form" id="pvZoom" aria-label="Yakınlaştırma"><option value="fit">Sığdır</option>${[50, 75, 100, 125, 150].map((z2) => `<option value="${z2}">%${z2}</option>`).join("")}</select>
      <button class="btn btn-sm" data-pv="+" type="button" aria-label="Yakınlaştır">+</button></div>
      ${note ? `<p class="muted sm" style="margin:4px 0">${esc(note)}</p>` : ""}
      <div class="pvwrap" id="pvWrap"><div class="pvpage" id="pvPage"><iframe class="pvframe" id="pvFrame" title="Ön izleme" style="width:${w}px" sandbox="allow-same-origin"></iframe></div></div>`,
      footer: `<button class="btn" data-a="x" type="button">Kapat</button>${onConfirm ? `<button class="btn btn-primary" data-a="ok" type="button">${esc(confirmLabel)}</button>` : ""}`
    });
    const fr = m.body.querySelector("#pvFrame"), page = m.body.querySelector("#pvPage"), wrap = m.body.querySelector("#pvWrap"), sel = m.body.querySelector("#pvZoom"), info = m.body.querySelector("#pvInfo");
    let h = 0, z = 1;
    const apply = () => {
      const v = sel.value;
      z = v === "fit" ? Math.min(1, Math.max(0.3, (wrap.clientWidth - 40) / w)) : +v / 100;
      fr.style.transform = `scale(${z})`;
      fr.style.height = h + "px";
      page.style.width = Math.round(w * z) + "px";
      page.style.height = Math.round(h * z) + "px";
    };
    fr.addEventListener("load", () => {
      const d = fr.contentDocument, st = d.createElement("style");
      st.textContent = `html{background:#fff}body{padding:${o === "l" ? 12 : 14}mm}`;
      d.head.appendChild(st);
      h = Math.max(d.documentElement.scrollHeight, 200);
      const secs = [...d.querySelectorAll(".pg")];
      const pages = secs.length ? secs.reduce((a, s) => a + Math.max(1, Math.ceil(s.getBoundingClientRect().height / PAGE_H[o])), 0) : Math.max(1, Math.ceil(h / PAGE_H[o]));
      info.textContent = `A4 ${o === "l" ? "yatay" : "dikey"} · yaklaşık ${pages} sayfa`;
      apply();
    });
    fr.srcdoc = html;
    m.el.addEventListener("change", (e) => {
      if (e.target === sel) apply();
    });
    m.el.addEventListener("click", async (e) => {
      const pv = e.target.closest("[data-pv]")?.dataset.pv;
      if (pv) {
        const steps = ["50", "75", "100", "125", "150"], cur = sel.value === "fit" ? String(Math.round(z * 100 / 25) * 25) : sel.value;
        let i = steps.indexOf(steps.includes(cur) ? cur : "100");
        i = Math.min(4, Math.max(0, i + (pv === "+" ? 1 : -1)));
        sel.value = steps[i];
        apply();
        return;
      }
      const a = e.target.closest("[data-a]")?.dataset.a;
      if (a === "x") m.close();
      else if (a === "ok") {
        m.close();
        await onConfirm?.();
      }
    });
    return m;
  }

