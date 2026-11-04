# Dilim 3 sınama listesi (SQL Server gerekir) — SINANDI 4.11.2026 (tüm maddeler geçti)

`OzlukDemo.exe --sqltest`, Windows kimliği ile bağlanın. Önce `docs/SQL.md` "Dilim 3" bölümündeki grup/kullanıcı adımları yapılmış olmalı (kendi hesabınız db_owner iken yalnızca 1-6 yapılabilir).

| # | Ne yapın | Beklenen |
|---|---|---|
| 1 | **Şemayı kur / yükselt** | "001_sema, 002_guvenlik" (hata varsa mesajı aynen iletin) |
| 2 | **Ben kimim** | Hesabınız, Kayıtlı: evet, Rol: yonetici |
| 3 | **Sürüm denetimi** | durum: tamam |
| 4 | Kullanıcıyı kaydet: bir iş arkadaşı hesabı, rol `goruntuleyici`; **Listele** | Listede iki kişi |
| 5 | Rolü `bozuk` yap, kaydet | "Geçersiz rol" hatası |
| 6 | Kendi rolünüzü `ik` yapıp kaydet | "En az bir etkin yönetici kalmalıdır" |
| 7 | Asgari sürümü çalışan sürümden büyük yaz | Reddedilir; çalışan sürüme eşit yazıp **Sürüm denetimi** tamam kalır |
| 8 | (Uygulama sürümü ile oynamadan) asgari sürümü bir önceki exe numarasına çek, eski exe'yi açıp bağlan | "Bu uygulama sürümü eski" ve bağlantı kurulmaz |
| 9 | İş arkadaşınız (grup üyesi, listede kayıtsız) exe'yi açar, **Ben kimim** | Kayıtlı: HAYIR; **Görebildiğim personel sayısı** 0 |
| 10 | Arkadaşınızı `goruntuleyici` kaydedin, **Ben kimim** | Rol: goruntuleyici; kullanıcı listesi komutu "yönetici yetkisi gerekir" der |
| 11 | Arkadaşınızla işlem günlüğü: ikinizin de yazdığı kayıtta `kullanici` sütunu | Her biri kendi hesabı (grup adı değil) — `ORIGINAL_LOGIN()` doğrulaması |

Not: ikinci kullanıcı sınamasında Veritabanı alanı `SST_Ozluk` olmalı (`master` bırakılırsa "sp_ben bulunamadı" hatası gelir). Kapsam sayıları uydurma kayıtla (2/1/0) doğrulandı.

Kapsam (birim alt ağacı) sınaması için birim ve personel verisi gerekir; Dilim 6'da organizasyon ekranıyla yapılacak. O zamana dek SSMS'te `INSERT` ile uydurma birim/personel girip kapsamlı kullanıcıyla `gorunenPersonel` sayısı denenebilir.
