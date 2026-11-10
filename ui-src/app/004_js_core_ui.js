  // src/js/core/ui.js
  function toast(msg, type = "ok") {
    const root = document.getElementById("toastRoot");
    if (!root) return;
    const el = document.createElement("div");
    el.className = `toast toast-${type}`;
    el.setAttribute("role", "status");
    el.textContent = msg;
    root.appendChild(el);
    setTimeout(() => el.remove(), type === "err" ? 9e3 : 4200);
  }
  var stack = [];
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !stack.length) return;
    const top = stack[stack.length - 1];
    top.requestClose();
  });
  var FS_MAP = [["ayar", ["Ayarlar", "Alan ad\u0131 ve yeri", "Asgari uygulama", "Kullan\u0131c\u0131lar ve yetkiler", "Kullan\u0131c\u0131 kopyalar\u0131", "G\u00fcvenlik sorusu", "PIN", "Veritaban\u0131", "Yedek \u015fifreli", "\u015eifreleme", "Alan pasife", "Standart alan", "Yeni \u00f6zel alanlar", "Ana hesap", "Belge t\u00fcr\u00fcn\u00fc", "Ge\u00e7erlilik tarihi", "Ayar dosyas\u0131", "SQLite dosyas\u0131", "Klas\u00f6rde mevcut", "Hassas veri"]], ["rapor", ["Veri sa\u011fl\u0131\u011f\u0131", "Yedek fark", "Yedekler", "\u0130\u015flem g\u00fcnl\u00fc\u011f\u00fc", "M\u00fckerrer", "D\u0131\u015fa aktar", "Personel verisi i\u00e7e", "Toplu d\u00fczenleme", "Toplu \u00e7\u0131kt\u0131", "\u00c7\u0131kt\u0131 \u00f6n izleme", "Yedekten geri", "Hatal\u0131 sat\u0131rlar", "Toplu belge", "Toplu ekle", "Toplu kullan\u0131c\u0131", "E\u015fle\u015ftirme \u015fablonu", "\u015eablonu sil", "Toplu ek bilgi", "Yeniden adland\u0131r", "Birle\u015ftirmeyi", "Dosya", "S\u00fcre takibi", "S\u00fcr\u00fcm ge\u00e7mi\u015fi", "Kay\u0131tl\u0131 filtreler", "Filtreyi", "Ayn\u0131 adl\u0131 filtre", "Kopya silinsin", "\u0130zleri sil", "Personel kayd\u0131 silinsin", "Kaydedilmemi\u015f", "Kay\u0131t tamamlanmad\u0131", "Talep iptal", "Belgeyi sil", "Grubu sil"]], ["org", ["Organizasyon \u015femas\u0131", "D\u00fc\u011f\u00fcm silinsin", "Ta\u015f\u0131:"]], ["yeni", ["Yeni personel", "Ayr\u0131l\u0131\u015f kayd\u0131", "Ek bilgi talep", "Bilgi talebi yan\u0131t\u0131", "Talep i\u00e7in", "Foto\u011fraf\u0131 k\u0131rp"]]];
  function fsFor(title) {
    const t = String(title).replace(/<[^>]*>/g, "");
    for (const [id, arr] of FS_MAP) if (arr.some((p) => t.startsWith(p))) return "fs-" + id;
    return "";
  }
  function openModal({ title = "", content = "", footer = "", width = 760, onRequestClose = null, onClose = null, cls = "" }) {
    document.getElementById("boot")?.remove();
    const root = document.getElementById("modalRoot");
    const wrap = document.createElement("div");
    wrap.className = "modal-wrap";
    wrap.innerHTML = `<div class="modal ${cls} ${fsFor(title)}" style="max-width:${width}px" role="dialog" aria-modal="true">
    <div class="modal-head"><h3 class="ft-baslik modal-title">${title}</h3><button type="button" class="modal-x" aria-label="Kapat" data-x>×</button></div>
    <div class="modal-body"></div><div class="modal-foot"></div></div>`;
    const api = {
      el: wrap,
      body: wrap.querySelector(".modal-body"),
      foot: wrap.querySelector(".modal-foot"),
      head: wrap.querySelector(".modal-head"),
      setTitle(t) {
        wrap.querySelector(".modal-title").innerHTML = t;
      },
      close() {
        const i = stack.indexOf(api);
        if (i >= 0) stack.splice(i, 1);
        wrap.remove();
        onClose?.();
      },
      requestClose() {
        onRequestClose ? onRequestClose(api) : api.close();
      }
    };
    if (typeof content === "string") api.body.innerHTML = content;
    else api.body.appendChild(content);
    if (typeof footer === "string") api.foot.innerHTML = footer;
    else api.foot.appendChild(footer);
    wrap.querySelector("[data-x]").addEventListener("click", () => api.requestClose());
    root.appendChild(wrap);
    stack.push(api);
    setTimeout(() => (wrap.querySelector("input:not([type=hidden]),select,textarea") || wrap.querySelector("button"))?.focus(), 30);
    return api;
  }
  function confirmDialog({ title, message, buttons }) {
    return new Promise((res) => {
      const foot = document.createElement("div");
      foot.className = "flex gap-2 justify-end w-full flex-wrap";
      let m;
      const done = (v) => {
        m.close();
        res(v);
      };
      buttons.forEach((b) => {
        const el = document.createElement("button");
        el.type = "button";
        el.className = "btn " + (b.kind === "primary" ? "btn-primary" : b.kind === "danger" ? "btn-danger" : "");
        el.textContent = b.label;
        el.addEventListener("click", () => done(b.id));
        foot.appendChild(el);
      });
      m = openModal({ title: esc(title), content: `<div class="confirm-msg">${message}</div>`, footer: foot, width: 520, onRequestClose: () => done(null) });
    });
  }
  function promptDialog({ title, label, value = "", validate = null, okLabel = "Tamam" }) {
    return new Promise((res) => {
      const foot = document.createElement("div");
      foot.className = "flex gap-2 justify-end w-full";
      foot.innerHTML = `<button class="btn" data-x type="button">Vazgeç</button><button class="btn btn-primary" data-ok type="button">${esc(okLabel)}</button>`;
      let m;
      const cancel = () => {
        m.close();
        res(null);
      };
      m = openModal({ title: esc(title), content: `<label class="fl" for="pdIn">${esc(label)}</label><input id="pdIn" class="inp ft-form" style="width:100%" value="${esc(value)}" autocomplete="off"><div class="errtxt" id="pdErr"></div>`, footer: foot, width: 460, onRequestClose: cancel });
      const inp = m.el.querySelector("#pdIn");
      inp.select();
      const ok = () => {
        const v = inp.value.trim();
        const err = !v ? "Boş olamaz" : validate?.(v) || "";
        if (err) {
          m.el.querySelector("#pdErr").textContent = err;
          return;
        }
        m.close();
        res(v);
      };
      foot.querySelector("[data-ok]").onclick = ok;
      foot.querySelector("[data-x]").onclick = cancel;
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          ok();
        }
      });
    });
  }
  function passwordDialog({ title, message = "", label = "Parola", confirm = false, ack = "", okLabel = "Tamam", verify = null, minLen = 8 }) {
    return new Promise((res) => {
      const foot = document.createElement("div");
      foot.className = "flex gap-2 justify-end w-full";
      foot.innerHTML = `<button class="btn" data-x type="button">Vazgeç</button><button class="btn btn-primary" data-ok type="button">${esc(okLabel)}</button>`;
      let m;
      const cancel = () => {
        m.close();
        res(null);
      };
      m = openModal({ title: esc(title), width: 500, footer: foot, onRequestClose: cancel, content: `${message ? `<div class="confirm-msg">${message}</div>` : ""}
      <label class="fl" for="pwA">${esc(label)}</label><input id="pwA" type="password" class="inp ft-form" style="width:100%" autocomplete="off">
      ${confirm ? '<label class="fl mt-2" for="pwB">Parola (tekrar)</label><input id="pwB" type="password" class="inp ft-form" style="width:100%" autocomplete="off">' : ""}
      ${ack ? `<label class="opt mt-2"><input type="checkbox" id="pwAck"> <span>${esc(ack)}</span></label>` : ""}<div class="errtxt" id="pwErr"></div>` });
      const q = (id) => m.el.querySelector(id), err = (t) => {
        q("#pwErr").textContent = t;
      };
      const ok = async () => {
        const a = q("#pwA").value;
        if (!a) return err("Parola boş olamaz");
        if (confirm) {
          if (a.length < minLen) return err(`${label} en az ${minLen} karakter olmalı`);
          if (a !== q("#pwB").value) return err("Parolalar aynı değil");
        }
        if (ack && !q("#pwAck").checked) return err("Devam etmek için onay kutusunu işaretleyin");
        if (verify) {
          const e = await verify(a);
          if (e) return err(e);
        }
        m.close();
        res(a);
      };
      foot.querySelector("[data-ok]").onclick = ok;
      foot.querySelector("[data-x]").onclick = cancel;
      m.el.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          ok();
        }
      });
    });
  }

