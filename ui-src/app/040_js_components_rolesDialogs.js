  // src/js/components/rolesDialogs.js
  async function setRolePin(c, role) {
    c.access.require("admin");
    const pin = await passwordDialog({
      title: `${ROLES[role]} PIN’i`,
      label: "PIN",
      minLen: 4,
      confirm: true,
      okLabel: "Kaydet",
      message: `<p>${ROLES[role]} rolüyle girişte kullanılacak PIN’i belirleyin (en az 4 karakter). PIN unutulursa yönetici yenisini belirler; <b>Yönetici PIN’i unutulursa</b> yalnızca veritabanını yedekten geri yüklemek mümkündür.</p>`
    });
    if (pin == null) return;
    await c.access.setPin(role, pin);
    toast(`${ROLES[role]} PIN’i kaydedildi`);
  }
  async function removeRolePin(c, role) {
    c.access.require("admin");
    const r = await confirmDialog({ title: "PIN’i kaldır", message: `<p>${ROLES[role]} rolünün PIN’i kaldırılacak${role === "yonetici" ? "; diğer rol kalmadıysa araç PIN’siz açılır" : ""}.</p>`, buttons: [{ id: "go", label: "Kaldır", kind: "danger" }, { id: null, label: "Vazgeç" }] });
    if (r !== "go") return;
    c.access.removePin(role);
    toast("PIN kaldırıldı", "warn");
  }
  function setSecurityQuestion(c) {
    c.access.require("admin");
    return new Promise((res) => {
      const foot = document.createElement("div");
      foot.className = "flex gap-2 justify-end w-full";
      foot.innerHTML = '<button class="btn" data-x type="button">Vazgeç</button><button class="btn btn-primary" data-ok type="button">Kaydet</button>';
      let m;
      const cancel = () => {
        m.close();
        res(false);
      };
      m = openModal({ title: "Güvenlik sorusu", width: 480, cls: "fitf", footer: foot, onRequestClose: cancel, content: `<p class="muted sm">PIN unutulduğunda giriş ekranındaki <b>“Şifremi unuttum”</b> bağlantısında bu soru sorulur; doğru cevapta yeni PIN belirlenir. Cevap düz yazılmaz, yalnızca tuzlu özeti veritabanında saklanır. Büyük/küçük harf ve Türkçe karakter farkı dikkate alınmaz. Cevabı tahmin edilmesi zor seçin.</p>
      <label class="fl" for="sqQ">Soru</label><input id="sqQ" class="inp ft-form" style="width:100%" autocomplete="off" value="${c.access.q ? c.access.q.soru.replace(/"/g, "&quot;") : ""}">
      <label class="fl mt-2" for="sqA">Cevap</label><input id="sqA" type="password" class="inp ft-form" style="width:100%" autocomplete="off">
      <label class="fl mt-2" for="sqB">Cevap (tekrar)</label><input id="sqB" type="password" class="inp ft-form" style="width:100%" autocomplete="off"><div class="errtxt" id="sqErr"></div>` });
      const g = (id) => m.el.querySelector(id);
      foot.querySelector("[data-x]").onclick = cancel;
      foot.querySelector("[data-ok]").onclick = async () => {
        try {
          if (g("#sqA").value !== g("#sqB").value) throw new Error("Cevaplar aynı değil");
          await c.access.setQuestion(g("#sqQ").value, g("#sqA").value);
          m.close();
          toast("Güvenlik sorusu kaydedildi");
          res(true);
        } catch (e) {
          g("#sqErr").textContent = e.message;
        }
      };
      g("#sqQ").focus();
    });
  }
  async function removeSecurityQuestion(c) {
    c.access.require("admin");
    const r = await confirmDialog({ title: "Güvenlik sorusunu kaldır", message: "<p>Kaldırılırsa “Şifremi unuttum” kullanılamaz.</p>", buttons: [{ id: "go", label: "Kaldır", kind: "danger" }, { id: null, label: "Vazgeç" }] });
    if (r === "go") {
      c.access.removeQuestion();
      toast("Güvenlik sorusu kaldırıldı", "warn");
    }
  }

