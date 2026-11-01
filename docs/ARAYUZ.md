# Arayüz ↔ C# köprü sözleşmesi

İstek: `{id, cmd, args}`. Yanıt: `{id, ok:true, ms, data}` veya `{id, ok:false, code, error}`.
Hata kodları: `komut`, `baglanti`, `yetki`, `cakisma`, `surum`, `dogrulama`, `hata`.
Her yeni komut bu tabloya eklenir (dilim bitiş şartı).

| Komut | Args | Dönüş | Yetki | Dilim |
|---|---|---|---|---|
| `ping` | — | `{pong, time}` | herkes | 1 |
| `runtime` | — | uygulama sürümü, WebView2, işletim sistemi, kullanıcı, yönetici mi | herkes | 1 |
| `loadConn` / `clearConn` | — | kayıtlı bağlantı bilgisi (parolasız) / siler | herkes | 0 |
| `connect` | server, database, windowsAuth, user, password, encrypt, trust, remember, useSaved | sürüm, edition, şifreli mi | herkes | 0 |
| `initSchema`, `dropSchema`, `addPerson`, `listPeople`, `updateBolum`, `blobTest` | — | kanıt çalışması komutları (demo tabloları) | db_owner | 0 |
| `semaDurum` | — | harmanlama, uygulanan/bekleyen betikler | db_owner | 2 |
| `semaUygula` | zorla | uygulanan betik adları | db_owner | 2 |
