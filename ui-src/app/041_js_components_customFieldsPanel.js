  // src/js/components/customFieldsPanel.js
  var CustomFieldsPanel = class {
    constructor(ctx) {
      this.c = ctx;
      this.edit = null;
    }
    mount(host) {
      this.host = host;
      this.edit = null;
      this.sedit = null;
      this.draw();
      ["input", "change"].forEach((t) => host.addEventListener(t, (e) => {
        if (e.target.id === "cfType") host.querySelector("#cfOptWrap").hidden = e.target.value !== "select";
        e.stopPropagation();
      }, true));
      host.addEventListener("click", (e) => this.click(e));
    }
    draw() {
      const svc = this.c.cfields, list = [...svc.list()].sort((a, b) => a.sira - b.sira || a.id - b.id), e = this.edit;
      const row = (d) => `<tr class="${d.aktif ? "" : "cf-off"}"><td><b>${esc(d.etiket)}</b>${d.zorunlu ? ' <span class="tag t-amb">zorunlu</span>' : ""}${d.hassas ? ' <span class="tag">hassas</span>' : ""}${svc.takipGun("ek_" + d.id) ? ` <span class="tag t-ok">takip ${svc.takipGun("ek_" + d.id)} g</span>` : ""}${this.c.sgroups.scopeOf("ek_" + d.id).length ? ` <span class="tag t-amb" title="Yalnızca bu durumlarda görünür">yalnızca: ${esc(this.c.sgroups.scopeLabel("ek_" + d.id))}</span>` : ""}</td>
      <td>${esc(svc.typeLabel(d.tur))}</td><td>${esc(svc.placeLabel(d.sekme))}</td><td>${svc.recordCount(d.id)}</td>
      <td>${d.aktif ? '<span class="tag t-ok">Etkin</span>' : '<span class="tag">Pasif</span>'}</td>
      <td class="cf-act"><button class="btn btn-sm" data-cf="up:${d.id}" type="button" aria-label="Yukarı" title="Yukarı">↑</button><button class="btn btn-sm" data-cf="down:${d.id}" type="button" aria-label="Aşağı" title="Aşağı">↓</button>
        ${d.aktif && d.tur === "date" ? `<button class="btn btn-sm" data-cf="tk:ek_${d.id}" type="button">${svc.takipGun("ek_" + d.id) ? "Takibi kapat" : "Süre takibi"}</button>` : ""}<button class="btn btn-sm" data-cf="scope:ek_${d.id}" type="button" title="Alanın hangi durumlarda görüneceği">Görünürlük</button><button class="btn btn-sm" data-cf="edit:${d.id}" type="button">Düzenle</button><button class="btn btn-sm" data-cf="${d.aktif ? "off" : "on"}:${d.id}" type="button">${d.aktif ? "Pasife al" : "Etkinleştir"}</button></td></tr>`;
      const std = svc.stdList(), tabName = (id) => PLACE_TABS.find((t) => t.id === id)?.l || "—";
      const srow = (f2) => `<tr class="${f2.aktif ? "" : "cf-off"}"><td><b>${esc(f2.l)}</b>${f2.l !== f2.l0 ? ` <span class="muted xs">(özgün ad: ${esc(f2.l0)})</span>` : ""}${f2.s ? ' <span class="tag">hassas</span>' : ""}${svc.takipGun(f2.k) ? ` <span class="tag t-ok">takip ${svc.takipGun(f2.k)} g</span>` : ""}${this.c.sgroups.scopeOf(f2.k).length ? ` <span class="tag t-amb" title="Yalnızca bu durumlarda görünür">yalnızca: ${esc(this.c.sgroups.scopeLabel(f2.k))}</span>` : ""}</td><td>${esc(svc.typeLabel(f2.t === "int" ? "num" : f2.t))}</td><td>${esc(tabName(f2.tab))}</td><td>${svc.stdCount(f2.k)}</td>
      <td>${f2.locked ? '<span class="tag">Çekirdek</span>' : f2.aktif ? '<span class="tag t-ok">Etkin</span>' : '<span class="tag">Pasif</span>'}</td>
      <td class="cf-act"><button class="btn btn-sm" data-cf="sup:${f2.k}" type="button" aria-label="Yukarı" title="Aynı sekmede yukarı">↑</button><button class="btn btn-sm" data-cf="sdown:${f2.k}" type="button" aria-label="Aşağı" title="Aynı sekmede aşağı">↓</button><button class="btn btn-sm" data-cf="sedit:${f2.k}" type="button">Ad / yer</button>${f2.locked ? "" : `<button class="btn btn-sm" data-cf="scope:${f2.k}" type="button" title="Alanın hangi durumlarda görüneceği">Görünürlük</button>`}${f2.aktif && svc.canTrack(f2.k) ? `<button class="btn btn-sm" data-cf="tk:${f2.k}" type="button">${svc.takipGun(f2.k) ? "Takibi kapat" : "Süre takibi"}</button>` : ""}${f2.locked ? '<span class="muted xs">pasife alınamaz</span>' : `<button class="btn btn-sm" data-cf="${f2.aktif ? "soff" : "son"}:${f2.k}" type="button">${f2.aktif ? "Pasife al" : "Etkinleştir"}</button>`}</td></tr>`;
      const f = e ? this.form(e) : "";
      this.host.innerHTML = `<section><h4 class="sec ft-baslik">Özel alanlar (ek tablo başlıkları)</h4>
      <p class="muted sm">Standart formun dışında ek bilgi gerektiğinde buradan alan ekleyin; alan personel tablosunda, özlük kartında, yeni personel sihirbazında, içe/dışa aktarmada ve (liste türünde) analizde otomatik görünür.
      <b>Pasife alınan alan</b> ekranlardan kalkar ama girilmiş veriler silinmez; yeniden etkinleştirince geri gelir.</p>
      ${list.length ? `<div class="cf-wrap"><table class="grid-t mini cf-t"><thead><tr><th>Alan</th><th>Tür</th><th>Yer</th><th>Dolu kayıt</th><th>Durum</th><th></th></tr></thead><tbody>${list.map(row).join("")}</tbody></table></div>` : '<p class="muted">Henüz özel alan tanımlanmadı.</p>'}
      ${f || '<div class="mt-2"><button class="btn" data-cf="new" type="button">+ Yeni alan ekle</button></div>'}</section>
      <section class="mt-4"><h4 class="sec ft-baslik">Standart alanlar</h4>
      <p class="muted sm">Hazır gelen alanlar. Kullanmadığınız alanı pasife alabilirsiniz; ekranlardan kalkar, <b>kayıtlardaki veri silinmez</b>. “Çekirdek” alanlar sistemin çalışması için gereklidir.</p>
      <div class="cf-wrap"><table class="grid-t mini cf-t"><thead><tr><th>Alan</th><th>Tür</th><th>Yer</th><th>Dolu kayıt</th><th>Durum</th><th></th></tr></thead><tbody>${std.map(srow).join("")}</tbody></table></div></section>`;
    }
    // "Ad / yer" düzenleme penceresi (açılır pencere)
    openStdEdit(k) {
      const svc = this.c.cfields, f = svc.stdList().find((x) => x.k === k);
      if (!f) return;
      const body = document.createElement("div");
      body.innerHTML = `<p class="muted sm">Yalnızca ekranda görünen ad ve yer değişir; veritabanındaki sütun ve kayıtlar aynı kalır. Ad; tablo başlığında, özlük kartında, sihirbazda, dışa aktarmada ve raporlarda kullanılır. Yer değişince alan, yeni personel sihirbazında da ilgili adıma taşınır.</p>
      <div class="fgrid"><div class="fld"><label class="fl" for="sName">Görünen ad *</label><input id="sName" class="inp ft-form" maxlength="40" value="${esc(f.l)}"></div>
      <div class="fld"><label class="fl" for="sTab">Özlük kartı sekmesi</label><select id="sTab" class="sel ft-form" ${f.tab === 8 ? "disabled" : ""}>${PLACE_TABS.map((p) => `<option value="${p.id}" ${p.id === f.tab ? "selected" : ""}>${esc(p.l)}</option>`).join("")}</select></div></div>
      ${f.t === "text" || f.tNum ? `<div class="fld mt-2"><label class="fl" for="sTur">Veri türü (sıralama ve doğrulama)</label><select id="sTur" class="sel ft-form"><option value="text" ${f.tNum ? "" : "selected"}>Metin (alfabetik sıralanır: 1, 10, 2)</option><option value="num" ${f.tNum ? "selected" : ""}>Sayı (sayısal sıralanır: 1, 2, 10; yalnızca rakam girilir)</option></select><div class="muted sm" id="sTurNote"></div></div>` : ""}
      <div class="muted sm mt-1">Özgün ad: <b>${esc(f.l0)}</b></div><div id="sErr" class="sm" style="color:#b3382c;min-height:1.2em;margin-top:6px"></div>`;
      const foot = document.createElement("div");
      foot.className = "flex gap-2 justify-end w-full flex-wrap";
      foot.innerHTML = `${f.degisti ? '<button class="btn" data-s="reset" type="button">Özgün ada ve yere döndür</button><div class="grow"></div>' : ""}<button class="btn" data-s="x" type="button">Vazgeç</button><button class="btn btn-primary" data-s="ok" type="button">Kaydet</button>`;
      const m = openModal({ title: "Alan adı ve yeri: " + esc(f.l0), content: body, footer: foot, width: 560, cls: "fitf" });
      body.querySelector("#sTur")?.addEventListener("change", (ev) => {
        const n = ev.target.value === "num" ? svc.nonNumCount(k) : 0;
        body.querySelector("#sTurNote").textContent = n ? `Dikkat: ${n} kayıtta rakam dışı değer var; bu kayıtlar sayısal sıralamada sona düşer ve düzenlenirken “sayı olmalı” uyarısı verir.` : "";
      });
      foot.addEventListener("click", (e) => {
        const a = e.target.closest("[data-s]")?.dataset.s;
        if (!a) return;
        if (a === "x") return m.close();
        try {
          if (a === "reset") {
            svc.resetStdView(k);
            toast("Özgün ad ve yere döndü");
          } else {
            svc.setStdView(k, { l: body.querySelector("#sName").value, tab: +body.querySelector("#sTab").value, t: body.querySelector("#sTur")?.value || "text" });
            toast("Alan adı/yeri kaydedildi");
          }
          m.close();
          if (this.host?.isConnected) this.draw();
        } catch (err) {
          body.querySelector("#sErr").textContent = err.message;
        }
      });
    }
    // "Görünürlük" penceresi: alan hangi durumlarda görünsün?
    openScopeEdit(k) {
      const svc = this.c.cfields, sg = this.c.sgroups, f = FIELDS.find((x) => x.k === k);
      if (!f) return;
      const cur = new Set(svc.scopeOf(k)), only = cur.size > 0;
      const opts = [["aktif", "Aktif personel (ayrılmamış herkes)"], ["ayrilan", "Ayrılan personel"], ...sg.list().map((g) => ["grp:" + g.id, "Durum grubu: " + g.ad])];
      const body = document.createElement("div");
      body.innerHTML = `<p class="muted sm">Seçtiğiniz durumların dışındaki personelde bu alan <b>kartta, yeni personel sihirbazında, analizde ve veri sağlığında</b> görünmez ve “eksik” sayılmaz. Girilmiş veri silinmez; kapsam dışı bir kişide alan zaten doluysa yine gösterilir. Kişi seçili durumlardan <b>herhangi birindeyse</b> alan görünür.</p>
      <label class="opt"><input type="radio" name="sc" value="all" ${only ? "" : "checked"}> Tüm durumlarda görünsün (varsayılan)</label>
      <label class="opt"><input type="radio" name="sc" value="only" ${only ? "checked" : ""}> Yalnızca seçilen durumlarda görünsün:</label>
      <div class="syorg" style="margin-left:22px" id="scList">${opts.map(([v, l]) => `<label class="opt"><input type="checkbox" data-sc="${esc(v)}" ${cur.has(v) ? "checked" : ""}> ${esc(l)}</label>`).join("")}</div>
      ${sg.list().length ? "" : '<p class="muted sm">Durum grubu tanımlı değil (Ayarlar › Durum grupları); grup eklerseniz burada seçilebilir.</p>'}
      <div id="scErr" class="sm" style="color:#b3382c;min-height:1.2em;margin-top:6px"></div>`;
      const foot = document.createElement("div");
      foot.className = "flex gap-2 justify-end w-full";
      foot.innerHTML = '<button class="btn" data-s="x" type="button">Vazgeç</button><button class="btn btn-primary" data-s="ok" type="button">Kaydet</button>';
      const m = openModal({ title: "Alan görünürlüğü: " + esc(f.l), content: body, footer: foot, width: 560, cls: "fitf" });
      body.addEventListener("change", (e) => {
        if (e.target.dataset?.sc !== void 0 && e.target.checked) body.querySelector('input[name=sc][value=only]').checked = true;
      });
      foot.addEventListener("click", (e) => {
        const a = e.target.closest("[data-s]")?.dataset.s;
        if (!a) return;
        if (a === "x") return m.close();
        try {
          const all = body.querySelector("input[name=sc]:checked").value === "all";
          svc.setScope(k, all ? [] : [...body.querySelectorAll("[data-sc]:checked")].map((x) => x.dataset.sc));
          toast("Alan görünürlüğü kaydedildi");
          m.close();
          if (this.host?.isConnected) this.draw();
        } catch (err) {
          body.querySelector("#scErr").textContent = err.message;
        }
      });
    }
    form(e) {
      const t = e.id ? e.tur : e.tur || "text";
      return `<div class="cf-form mt-3"><h4 class="sec ft-baslik">${e.id ? "Alanı düzenle" : "Yeni alan"}</h4>
      <div class="fgrid"><div class="fld"><label class="fl" for="cfName">Alan adı *</label><input id="cfName" class="inp ft-form" maxlength="40" value="${esc(e.etiket || "")}" placeholder="Örn: Ayakkabı bedeni"></div>
      <div class="fld"><label class="fl" for="cfType">Tür</label><select id="cfType" class="sel ft-form" ${e.id && !["text", "num"].includes(e.tur) ? "disabled" : ""}>${CUSTOM_TYPES.filter(([v]) => !e.id || !["text", "num"].includes(e.tur) || ["text", "num"].includes(v)).map(([v, l]) => `<option value="${v}" ${v === t ? "selected" : ""}>${l}</option>`).join("")}</select></div>
      <div class="fld wide" id="cfOptWrap" ${t === "select" ? "" : "hidden"}><label class="fl" for="cfOpts">Seçenekler (her satıra bir tane) *</label><textarea id="cfOpts" class="inp ft-form" rows="4">${esc(e.secenekler || "")}</textarea></div>
      <div class="fld"><label class="fl" for="cfTab">Özlük kartı sekmesi / sihirbaz adımı</label><select id="cfTab" class="sel ft-form">${PLACE_TABS.map((p) => `<option value="${p.id}" ${p.id === (e.sekme || 7) ? "selected" : ""}>${esc(p.l)}</option>`).join("")}</select></div>
      <div class="fld"><div class="fl">Seçenekler</div>
        <label class="opt"><input type="checkbox" id="cfReq" ${e.zorunlu ? "checked" : ""}> Zorunlu (yeni kayıt ve kart düzenlemede doldurulmalı)</label>
        <label class="opt"><input type="checkbox" id="cfSens" ${e.hassas ? "checked" : ""}> Hassas (maskelenir, “Göster” ile açılır)</label>
        <label class="opt"><input type="checkbox" id="cfWide" ${e.genis ? "checked" : ""}> Kartta tam genişlik</label>
        ${e.id ? "" : `<label class="opt"><input type="checkbox" id="cfCol" checked> Personel tablosunda sütun olarak göster</label>`}</div></div>
      <div class="flex gap-2 mt-2"><button class="btn btn-primary" data-cf="save" type="button">${e.id ? "Kaydet" : "Alanı ekle"}</button><button class="btn" data-cf="cancel" type="button">Vazgeç</button></div></div>`;
    }
    read() {
      const q = (id) => this.host.querySelector(id);
      return { id: this.edit.id, etiket: q("#cfName").value, tur: q("#cfType").value, secenekler: q("#cfOpts").value, sekme: +q("#cfTab").value, zorunlu: q("#cfReq").checked, hassas: q("#cfSens").checked, genis: q("#cfWide").checked, col: !!q("#cfCol")?.checked };
    }
    async click(e) {
      const b = e.target.closest("[data-cf]");
      if (!b) return;
      const [a, ids] = b.dataset.cf.split(":"), id = +ids, svc = this.c.cfields;
      try {
        if (a === "scope") {
          this.openScopeEdit(ids);
          return;
        } else if (a === "sedit") {
          this.openStdEdit(ids);
          return;
        } else if (a === "sup" || a === "sdown") svc.moveStd(ids, a === "sup" ? -1 : 1);
        else if (a === "new") this.edit = { tur: "text", sekme: 7 };
        else if (a === "cancel") this.edit = null;
        else if (a === "edit") this.edit = { ...svc.list().find((d) => d.id === id) };
        else if (a === "tk") {
          if (svc.takipGun(ids)) {
            svc.setTakip(ids, 0);
            toast("Süre takibi kapatıldı, kart kaldırıldı");
          } else {
            const g = await promptDialog({ title: "Süre takibi", label: "Bitişe kaç gün kala uyarı çıksın?", value: "90", okLabel: "Takibi aç", validate: (v) => /^\d+$/.test(v.trim()) && +v >= 1 && +v <= 3650 ? "" : "1 ile 3650 arasında gün girin" });
            if (g == null) return;
            svc.setTakip(ids, +g);
            toast("Süre takibi açıldı: analiz sayfasında kart oluşturuldu");
          }
        } else if (a === "son" || a === "soff") {
          const f = svc.stdList().find((x) => x.k === ids), n = svc.stdCount(ids);
          if (a === "soff") {
            const r = await confirmDialog({ title: "Standart alan pasife alınsın mı?", message: `<p><b>${esc(f.l)}</b> tablo, kart, sihirbaz, dışa aktarma ve analizden kalkar.</p><p>${n} kayıttaki bilgi <b>silinmez</b>; alanı yeniden etkinleştirince geri gelir.</p>`, buttons: [{ id: "ok", label: "Pasife al", kind: "primary" }, { id: "no", label: "Vazgeç" }] });
            if (r !== "ok") return;
          }
          svc.setStdActive(ids, a === "son");
        } else if (a === "save") {
          const p = this.read();
          if (p.id) {
            svc.update(p.id, p);
            toast("Alan güncellendi");
          } else {
            const k = await svc.add(p);
            if (p.col) {
              const cols = [...this.c.store.get("cols"), k];
              this.c.store.set({ cols });
              localStorage.setItem("ozluk_cols_v1", JSON.stringify(cols));
            }
            toast("Alan eklendi");
          }
          this.edit = null;
        } else if (a === "off") {
          const d = svc.list().find((x) => x.id === id), n = svc.recordCount(id);
          const r = await confirmDialog({ title: "Alan pasife alınsın mı?", message: `<p><b>${esc(d.etiket)}</b> tablo, kart, sihirbaz, dışa aktarma ve analizden kalkar.</p><p>${n} kayıttaki bilgi <b>silinmez</b>; alanı yeniden etkinleştirince geri gelir.</p>`, buttons: [{ id: "ok", label: "Pasife al", kind: "primary" }, { id: "no", label: "Vazgeç" }] });
          if (r !== "ok") return;
          svc.setActive(id, false);
        } else if (a === "on") svc.setActive(id, true);
        else if (a === "up" || a === "down") svc.move(id, a === "up" ? -1 : 1);
      } catch (err) {
        toast(err.message, "err");
        return;
      }
      this.draw();
    }
  };

