# Dilim 11b sınama listesi (Outlook ile sınanmadı)

Ön koşul: bilgisayarda **klasik Outlook** kurulu ve açık. Yeni Outlook (web) desteklenmez.

| # | Kim | Ne yapar | Beklenen |
|---|-----|----------|----------|
| 1 | Düzenleyici/yönetici | Bir kişide "Ek bilgi talep et" aç | Alt tarafta "Outlook'ta aç (ekli)" düğmesi görünür (Outlook yoksa görünmez) |
| 2 | Aynı | Alıcıyı doldur, "Outlook'ta aç" | Outlook'ta yeni mail penceresi: alıcı, konu, metin dolu; Excel formu ekli. Gönder'e SEN basarsın |
| 3 | Aynı | Alıcıya geçersiz adres yaz (`abc`) | "Geçersiz e-posta adresi" uyarısı, talep kaydı iptal edilir |
| 4 | Aynı | Outlook kapalıyken dene | Outlook kendiliğinden açılır ve taslak çıkar (olmazsa hata mesajını yaz) |
| 5 | Yönetici | Toplu talep (3 kişilik küçük seçim), "Outlook Taslaklar klasörüne kaydet" işaretli | Outlook > Taslaklar'da 3 mail, her birinde kendi Excel formu ekli. Hiçbiri gönderilmemiş |
| 6 | Aynı | Toplu talepte Outlook'u kapat/hata ver | Zip yine iner; "Outlook: … (kalan taslaklar yalnızca zip içindedir)" uyarısı |
| 7 | Görüntüleyici | Bilgi talebi | Yetki uyarısı (edit gerekir), Outlook açılmaz |
| 8 | Sen | Antivirüs uyarısı çıkarsa | Hangi uyarı olduğunu yaz (BT'ye bildirilecek) |
