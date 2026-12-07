# Dilim 34 sınama listesi — Satın Almalar (SQL 026 sunucuda sınanmadı)

Önkoşul: db_owner hesabıyla `OzlukDemo.exe --sqltest` › Bağlan › **Şema kurulumu** (uygulama şemayı kendiliğinden kurmaz; 026 bekleyen olarak görünür). Yönetici ve İK hesabıyla denenir.

| # | Kim | Ne yapar | Beklenen |
|---|---|---|---|
| 1 | Yönetici | Soldaki menüde "Satın Almalar"a tıklar | Menü görünür; boş liste ve "Henüz satın alma kaydı yok" |
| 2 | Yönetici | "+ Yeni Satın Alma": sorumlu personel (listeden), firma, tutar `1.234,50`, bölge "+ Yeni ekle", Ekle | "Yeni kayıt eklendi"; listede görünür; tutar 1.234,50; yeni bölge havuza eklenir |
| 3 | Yönetici | Sorumlu personeli listeden seçer | Sicil, telefon, e-posta, masraf yeri, ana hesap dolar (varsa) |
| 4 | Yönetici | Kayıt satırında ✎ ile firmayı değiştirir, not yazar | "Kayıt güncellendi"; detayda geçmişte `Firma...: "eski" → "yeni" [kullanıcı]` satırı ve not |
| 5 | Yönetici | ⧉ "Kopyala ve Düzenle" | Pencere "Kopyadan Yeni Satın Alma"; talep/SAT tarihi bugün; SAT/SAS/Ek SAT emri ve Red nedeni boş; Ekle ile yeni kayıt oluşur, eskisi değişmez |
| 6 | Yönetici + 2. yönetici | İkisi aynı kaydı açar; biri kaydeder, diğeri kaydetmeye çalışır | İkincisi "Kayıt başka biri tarafından değiştirilmiş" hatası alır; liste yenilenir |
| 7 | Yönetici | 🗑 Sil | Onaydan sonra kayıt listeden kalkar (veritabanında `silindi_zaman` dolu) |
| 8 | Yönetici | "Havuzları Yönet": değer ekle/sil | Yeni kayıt formunda listede görünür/kaybolur; kayıtlardaki değer değişmez |
| 9 | Yönetici | Arama kutusuna "istanbul"; kartlara tıklama; Gelişmiş Filtre | Türkçe harf duyarsız arama; kart/filtre listeyi süzer, "Filtreleri Temizle" sıfırlar |
| 10 | Yönetici | Detayda "🖨 Yazdır" | Seçenek penceresi; yazdırma penceresi açılır (geçmiş seçeneğiyle) |
| 11 | İK | Menüyü açar | Liste ve detay görünür; "+ Yeni", "Havuzları Yönet", ✎ ⧉ 🗑, Düzenle/Sil **yok**; yazdırma var |
| 12 | Görüntüleyici / Personel | Menüye bakar | "Satın Almalar" menüsü **yok** |
| 13 | Yönetici | İşlem günlüğü | "Satın alma ekle/güncelle/sil/havuz" satırları, işlemi yapan kullanıcıyla |
| 14 | Yönetici | Diğer sekmelere geçip döner | Özlük ekranlarının görünümü bozulmamış; Satın Almalar'a dönünce liste yeniden yüklenir |
