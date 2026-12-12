# Dilim 12 — Kod sağlığı (HAZIRLIK; çalıştırma sırası sona bırakıldı)

**Karar (7.11.2026): bu dilim HER ZAMAN EN SON dilimdir; başka hiçbir dilim kodlanmadan kod sağlığına bakılmaz (yeni dilim eklenirse bu dilim yine sona kalır).** Bu dilim şimdi uygulanmaz. Sıra: tüm PR'lar birleşir → kullanıcı sınamaları biter → Dilim 13 (belge modülü) → taşıma ve pilot → **bu dilim (kod sağlığı turu)** → komple fonksiyon testi → canlıya alma. Araçlar önce yalnızca RAPOR üretir; derlemeyi bozmaz.

## Kapsam
| Alan | Araç | Ne arar | Not |
|---|---|---|---|
| C# | Roslyn çözümleyicileri (`IDE0051/0052/0059`, `CS0169`, `CA*`) | kullanılmayan özel üye/alan/değişken (ölü kod) | `EnforceCodeStyleInBuild` açılır; Dilim 11'de güvenlik çözümleyicileri zaten açık (CA2100: 16 uyarı, hepsi sütun beyaz listesi nedeniyle yanlış alarm; `.editorconfig` ile bastırılacak) |
| C# | SonarAnalyzer.CSharp (NuGet) | hata kokusu, güvenlik, karmaşıklık | sunucu gerekmez |
| C# mimari | NetArchTest.Rules (xUnit) | katman kuralları | örnek kurallar aşağıda |
| C# | coverlet | testlerin hiç dokunmadığı kod | ölü kod adayı listesi |
| Arayüz | ESLint (`no-unused-vars`, `no-undef`), jscpd | kullanılmayan işlev, tanımsız ad, kopya kod | `ui-src/app/*.js` birleşik tek betik; global listesi gerekir |
| SQL | SQLFluff (tsql) | biçim ve yaygın hatalar | sunucu sınaması yerine geçmez |
| Bağımlılık | Dependabot (+ `dotnet list package --vulnerable`) | eski/açıklı paket | özel depoda ücretsiz |
| Gizli bilgi | gitleaks | — | Dilim 11'de kuruldu |

## Önerilen mimari kuralları (NetArchTest)
1. `Bridge.Commands` doğrudan `SqlCommand` kullanmaz; yalnızca `Services` kullanır.
2. Kayıtlı her köprü komutu `docs/ARAYUZ.md` tablosunda geçer.
3. Hiçbir SQL betiği tablolara doğrudan `GRANT SELECT/INSERT/UPDATE/DELETE` vermez (RLS'li `personeller` hariç, belgelenmiş).
4. Her `sp_*` yordamı `GRANT EXECUTE ... TO ozluk_kullanici` alır; `WITH EXECUTE AS OWNER` varsa ilk satırlarda yetki denetimi bulunur.
5. Uygulanmış numaralı betik değiştirilmez (betik özetleri sabit tutulur).
6. `Security` ad alanı `Services`/`Bridge`'e bağımlı olmaz.

## Çalıştırma adımları (zamanı gelince)
1. Yeni dal `dilim-12-kod-sagligi`; araçlar yalnız rapor modunda eklenir (`continue-on-error`).
2. İlk rapor: ölü kod adayları, ESLint bulguları, kapsam yüzdesi → `docs/kod-sagligi-rapor.md`.
3. Bulgular birlikte ayıklanır: ölü kod silinir, yanlış alarm `.editorconfig`/`.eslintrc` ile bastırılır.
4. Mimari kuralları xUnit testi olarak kalıcı eklenir (bunlar baştan kırmızı olabilir, düzeltme sonrası zorunlu).
5. Rapor modu kaldırılır; yeni uyarı derlemeyi kırar.
6. Her silme sonrası tam test: C# testleri, Playwright mock testi, kullanıcı sınama listesinden duman turu.

## Tam fonksiyon testi (bu dilimden sonra)
Tüm sınama listeleri (`docs/test-dilim-*.md`) yeni exe ile baştan, iki bilgisayar ve üç rolle (yönetici / düzenleyici / görüntüleyici, biri kapsamlı) yürütülür; sonra pilot ve canlıya geçiş (`docs/TASIMA.md`).

## Durum (9.11.2026, tur 1)
- **Yapıldı:** ESLint (13 bulgu → 0), jscpd (0 kopya), `tools/mimari_kontrol.py` (kurallar 1–6 betikle; 1 bulgu: ARAYUZ.md eksik komut, giderildi), `kod-sagligi.yml` CI, Dependabot, SonarAnalyzer + IDE0051/52/59 uyarıları, `.editorconfig` (CA2100 önerilere indirildi).
- **Kural 5 (uygulanmış betik değişmez):** betik numarası denetimi var; içerik özeti `Dilim11Tests`/Migrator betik özetleriyle korunur.
- **Bilerek yapılmayan:** coverlet (kapsam yüzdesi karar vermiyor), SQLFluff (T-SQL kuralları gürültülü; sunucu sınaması yerine geçmez), NetArchTest paketi (kurallar bağımsız betikte, derleyici gerektirmez).
- **Sonraki adım:** derleme logundaki IDE0051/0052/0059 ve Sonar uyarıları okunur; gerçek ölü kod silinir, yanlış alarm `.editorconfig` ile bastırılır; sonra uyarılar hataya çevrilir. Tam fonksiyon testi ve pilot bundan sonra.

## Dilim 25 (14.11.2026)
- Gerçek SQL Server testi CI'da (`sql-test.yml`), arayüz duman testi (`arayuz-test.yml`), uygulama içi "Sunucu denetimi". Kod/işlev hataları da bu testlerle yakalanır; yalnız harmanlama/derleme değil.

## Ölü kod taraması (Dilim 39)
`tools/olu_kod_tara.py` kod-sagligi iş akışında bilgi amaçlı çalışır (`continue-on-error`); bulgu sayıları iş özetinde görünür. Rapor: docs/OLU-KOD-RAPORU.md.
