# Dilim 6b sınama listesi (SQL Server gerekir) — SINANMADI

Önce `--sqltest` ile bağlanıp **Şemayı kur / yükselt** (005_organizasyon uygulanır). Yalnızca uydurma birimlerle deneyin.

| # | Kim | Ne yapın | Beklenen |
|---|---|---|---|
| 1 | yönetici | Ayarlar → Organizasyon ve sayaç sekmesi | Sekme görünür, ağaç gelir |
| 2 | yönetici | Kök altına "Deneme Daire" ekleyin | Ağaçta görünür; SSMS: `SELECT * FROM dbo.organizasyon` yeni satır; `islem_log`'da "Organizasyon" kaydı |
| 3 | yönetici | Altına "Deneme Şube" ekleyin, hemen adını değiştirin | Hata yok; SSMS'te `ust_id` doğru, ad güncel |
| 4 | yönetici | Programı kapatıp açın | Düğümler yerinde |
| 5 | yönetici | Bir test personelini Deneme Şube'ye atayın (kart → birim), sonra Şube'yi "Deneme Şube 2" yapın | Personelin bölüm metni yeni yolu gösterir; SSMS: `personeller.bolum` güncel, `personel_degisiklik`'te "organizasyon: yeniden adlandırma" satırı |
| 6 | yönetici | Düğüme ana hesap / masraf yeri girin | Bağlı personele yansır; geçmişte satırlar |
| 7 | yönetici | Düğümü başka dala taşıyın, yukarı/aşağı sıralayın | SSMS'te `ust_id`, `sira` güncel |
| 8 | yönetici | Aynı üstte aynı adla ikinci düğüm eklemeyi deneyin | Arayüz uyarır (yerel kontrol) |
| 9 | yönetici | Düğüm silin (personeli "Tanımsız"a) | Düğüm yok; personelin `org_id` NULL; günlükte "Silindi" |
| 10 | arkadaş (düzenleyici) | Ayarlar'a girin | Organizasyon sekmesi yok / düzenleme yapamaz; arkadaşın kapsamındaki ağaç değişikliğinizi yenileyince görür |
| 11 | siz | SSMS'te: `EXEC dbo.sp_org_yaz N'[{"t":"a","tmp":1,"ad":"X","ust":null,"sira":1}]'` (görüntüleyici hesabıyla çalışamazsınız; yalnızca yönetici hesabıyla) | Yönetici: satır eklenir; sonra silin |

## Otomatik yenileme (6b'ye eklendi)
Programı iki bilgisayarda açın; A'da birim/ayar/personel değiştirin; B'ye dokunmadan en çok ~40 sn bekleyin. B'de "Başkasının değişikliği yüklendi" çıkar. B'de pencere veya yazı alanı açıksa yenileme bekler, kapatınca yapılır.
