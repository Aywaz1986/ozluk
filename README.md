# Özlük

SQL Server'a doğrudan bağlanan tek dosyalık Windows uygulaması (.NET 10 + WebView2).

- Bu depoda **veri yoktur**: veritabanı, Excel, fotoğraf, parola ve bağlantı bilgisi asla yüklenmez (`.gitignore`).
- Her gönderimde GitHub Actions uygulamayı Windows'ta derler. Çıktı: Actions → ilgili çalıştırma → Artifacts.
- WebView2 sabit sürüm klasörü depoda değildir, dağıtım sırasında elle eklenir.
- Yerel derleme: `build.bat` (.NET 10 SDK gerekir).
