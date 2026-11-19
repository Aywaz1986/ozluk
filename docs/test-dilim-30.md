# Dilim 30 sınama listesi (bağlantı sınaması)
Hedef: İstanbul'daki, "wait operation timed out" alan bilgisayarlarla Ankara'daki sorunsuz bilgisayarları karşılaştırmak.
1. **Sorunsuz PC (Ankara):** Yönetici bağlantı formunu aç (hata ekranında "Yönetici: bağlantı ayarları") veya sunucu adını bozarak hata ekranına düş; "Bağlantıyı sına". Beklenen: tüm adımlar yeşil, karar "Sorun görünmüyor", süreler (TCP/SQL) birkaç yüz ms altında.
2. **Hatalı PC (İstanbul):** hata ekranında "Bağlantıyı sına". Beklenen: "Port bağlantısı" ✖ ve karar "…ULAŞILAMIYOR" (zaman aşımı) ya da "reddedildi"; "Yol izleme" son yanıt veren sıçramayı göstermeli. Rapor "Bu bilgisayar" bölümünde IP, VPN/sanal, ağ geçidi ve DNS'i içermeli.
3. "Raporu kopyala" → Not Defteri'ne yapıştır: düz metin, parola yok. "Dosyaya kaydet" → .txt iner (Türkçe karakterler doğru).
4. **Karşılaştır:** iki bilgisayarın raporunda şunlara bak: IP/alt ağ (aynı VLAN mı), VPN, Wi-Fi/kablo, DNS sunucuları, "Ad çözümleme" çıktısı (aynı IP mi?). Raporu BT'ye gönder; istenecek: "<PC IP'si> → TOKA03:50959 TCP erişimi açılsın".
5. Ad çözümleme hatası çıkarsa: formda sunucu adını IP ile (ör. `10.x.x.x,50959`) yazıp tekrar sına; IP ile çalışıyorsa sorun DNS'tedir.
6. "Yeniden sına" ve "Kapat" düğmeleri çalışmalı; sınama sırasında "Sınanıyor…" görünmeli (hata varsa 30 sn'ye kadar sürebilir).
6b. **MTU (asıl şüpheli):** Port ✔ ama "SQL oturumu" zaman aşımı veriyorsa ve "Paket boyutu (MTU)" ⚠ ise sorun hat MTU'sudur (kılavuz §14: `ping -f -l 1400 <sunucu>`). Rapordaki B/✔/✖ satırlarını BT'ye ilet.
7. Port açık ama SQL ✖ ise karar "Ağ bağlantısı sağlam…" demeli ve SQL hata numarasını göstermeli (ağ sorunu değil).
