1. Veri sağlığı > "E-posta biçimi hatalı": satırda Düzelt/Yoksay/Kartı aç var. Düzelt > geçerli e-posta > Kaydet: satır listeden düşer, kişinin değişiklik geçmişinde "Veri sağlığı" gerekçesi görünür.
2. "Organizasyon biriminde yer almıyor" > Düzelt: birim seçici açılır; seçip Kaydet: satır düşer.
3. TC / ad / GSM / tarih / MSB / kullanıcı adı kontrollerinde Düzelt ilgili alanları gösterir; geçersiz değer girilirse pencerede hata yazar.
4. Mükerrer kontrolü: "Mükerrer değil" grubu listeden çıkarır; "Birleştir…" Mükerrer kayıtlar penceresini o grup seçili açar, birleştirme eskisi gibi çalışır.
5. Herhangi bir kontrolde Yoksay: satır düşer, altta "1 kayıt yoksayıldı > Göster > Yoksaymayı kaldır" ile geri gelir. Yeniden tarayınca yoksayılan çıkmaz.
6. Yönetici olmayan kullanıcıda Yoksay: "yalnızca yönetici" uyarısı (ortak ayar). SQL yok, sunucu tarafı sınanmadı.
