const fs=require('fs');const d=require('docx');
const {Document,Packer,Paragraph,TextRun,ImageRun,HeadingLevel,AlignmentType,Table,TableRow,TableCell,WidthType,ShadingType,BorderStyle,LevelFormat,PageBreak,TableOfContents,Footer,PageNumber}=d;
const FONT="Calibri";
let FIG=0;const img=(n,c0)=>{const cap="Şekil "+(++FIG)+" – "+c0;return [new Paragraph({alignment:AlignmentType.CENTER,spacing:{before:120,after:60},keepNext:true,children:[new ImageRun({type:"png",data:fs.readFileSync(`shots/${n}.png`),transformation:{width:560,height:373},altText:{title:cap,description:cap,name:n}})]}),
 new Paragraph({alignment:AlignmentType.CENTER,spacing:{after:200},children:[new TextRun({text:cap,italics:true,size:18,color:"555555"})]})];};
const h1=t=>new Paragraph({heading:HeadingLevel.HEADING_1,children:[new TextRun(t)]});
const h2=t=>new Paragraph({heading:HeadingLevel.HEADING_2,children:[new TextRun(t)]});
const run=(t)=>{const parts=t.split(/(\*\*[^*]+\*\*)/);return parts.map(p=>p.startsWith("**")?new TextRun({text:p.slice(2,-2),bold:true}):new TextRun(p));};
const p=t=>new Paragraph({spacing:{after:120},children:run(t)});
const b=t=>new Paragraph({numbering:{reference:"bul",level:0},spacing:{after:60},children:run(t)});
const n=(t,ref="num1")=>new Paragraph({numbering:{reference:ref,level:0},spacing:{after:60},children:run(t)});
const note=(t,fill="FFF4D6")=>new Table({width:{size:9360,type:WidthType.DXA},columnWidths:[9360],rows:[new TableRow({children:[new TableCell({width:{size:9360,type:WidthType.DXA},shading:{fill,type:ShadingType.CLEAR,color:"auto"},margins:{top:100,bottom:100,left:160,right:160},children:[new Paragraph({children:run(t)})]})]})]});
const sp=()=>new Paragraph({spacing:{after:80},children:[]});
const tbl=(w,rows)=>new Table({width:{size:w.reduce((a,c)=>a+c,0),type:WidthType.DXA},columnWidths:w,rows:rows.map((r,i)=>new TableRow({tableHeader:i==0,children:r.map((c,j)=>new TableCell({width:{size:w[j],type:WidthType.DXA},margins:{top:70,bottom:70,left:110,right:110},shading:i==0?{fill:"1F3A5F",type:ShadingType.CLEAR,color:"auto"}:undefined,children:[new Paragraph({children:[new TextRun({text:c,bold:i==0,color:i==0?"FFFFFF":undefined,size:20})]})]}))}))});
const C=[];
C.push(new Paragraph({spacing:{before:2400,after:200},alignment:AlignmentType.CENTER,children:[new TextRun({text:"Personel Özlük Bilgi Yönetimi",bold:true,size:52,color:"1F3A5F"})]}));
C.push(new Paragraph({alignment:AlignmentType.CENTER,spacing:{after:200},children:[new TextRun({text:"Resimli Kullanma Kılavuzu",size:34,color:"444444"})]}));
C.push(new Paragraph({alignment:AlignmentType.CENTER,spacing:{after:1200},children:[new TextRun({text:"SQL Server sürümü (Windows, tek exe)",size:24,color:"666666"})]}));
C.push(note("**Bu kılavuzdaki ekran görüntüleri** uydurma örnek verilerle (Kişi 1, Test Birimi gibi) alınmıştır; gerçek personel verisi içermez. Ekranlar sürüme göre küçük farklar gösterebilir. Gördüğünüz menüler yetkinize göre değişir.","E8F0FA"));
C.push(new Paragraph({children:[new PageBreak()]}));
C.push(new Paragraph({heading:HeadingLevel.HEADING_1,children:[new TextRun("İçindekiler")]}));
C.push(new TableOfContents("İçindekiler",{hyperlink:true,headingStyleRange:"1-2"}));
C.push(new Paragraph({children:[new PageBreak()]}));

C.push(h1("1. Uygulama nedir?"));
C.push(p("Personel Özlük Bilgi Yönetimi, kurumdaki personelin özlük bilgilerini, fotoğraflarını ve belgelerini tek bir yerde tutan Windows uygulamasıdır. Uygulama tek bir .exe dosyasıdır; veriler kurumun SQL Server sunucusunda (SST_Ozluk veritabanı) saklanır. Kurulum gerekmez."));
C.push(h2("1.1 Roller"));
C.push(p("Uygulamayı açan herkes Windows hesabıyla tanınır; ayrı kullanıcı adı ve parola yoktur. Ne göreceğinizi ve yapabileceğinizi rolünüz belirler:"));
C.push(tbl([2000,7360],[["Rol","Ne yapabilir"],["Yönetici","Her şey: veri düzenleme, ayarlar, kullanıcılar ve yetkiler, onay verme. Kapsamı kısıtlanabilir (yalnız bir birim) ya da tüm kurum olabilir."],["İK","Personel kayıtlarını görür ve düzenler; yetkisine göre belge, talep ve onay işlemleri yapar."],["Görüntüleyici","Yalnız okuma. Düzenleme düğmeleri görünmez."],["Personel","Yalnız kendi kartını görür; yetkisi varsa bilgilerini güncelleme talebi gönderir (bkz. Bölüm 11)."]]));
C.push(sp());
C.push(note("Yetki, sunucudaki kullanıcı kaydından gelir. Listede olmayan biri uygulamayı açsa bile veri göremez. Personel yetkisi ise personel listesindeki “kullanıcı adı” alanıyla eşleşmeden otomatik gelir."));

C.push(h1("2. Başlarken"));
C.push(h2("2.1 Uygulamayı açmak"));
C.push(n("Ozluk.exe dosyasına çift tıklayın. Aynı klasörde ek bir kurulum dosyası gerekmez.","n2"));
C.push(n("Uygulama sunucuya Windows kimliğinizle kendiliğinden bağlanır. Sunucu adresi bilgisayara yönetici tarafından bir kez tanımlanır.","n2"));
C.push(n("İlk açılışta veritabanı şeması eskiyse yönetici hesabıyla açıldığında uygulama kendiliğinden günceller.","n2"));
C.push(...img("00_baglan","Bağlantı tanımlanmamışsa uyarı. Bu iletiyi görürseniz yöneticinize başvurun."));
C.push(p("Bağlantı yavaşsa ya da “zaman aşımı” hatası verirse ağ yolunda paket boyutu sorunu olabilir; BT birimine bildirin (bkz. Bölüm 14)."));
C.push(h2("2.2 Ekran düzeni"));
C.push(b("**Sol menü:** Genel analiz, Personel listesi, Personel albümü, Bilgi talepleri ve güncelleme, Satın Almalar (yalnız yönetici ve İK), İçe aktar, Dışa aktar, Toplu çıktı, Yedekler, Veri sağlığı, İşlem günlüğü, Ayarlar. Yetkinize göre bazıları görünmez."));
C.push(b("**Üst çubuk:** Arama kutusu (sicil, ad, TC, bölüm, kullanıcı adı, SAP, PC kodu ile arar)."));
C.push(b("**Sol alt:** Sunucu durumu. Yeşil “Bağlandı” sunucuya erişildiğini gösterir; sürüm numarası yanında yazar."));
C.push(b("**Sunucu denetimi (yönetici):** Sol alttaki bağlantı panelini genişletip “Sunucu denetimi” düğmesine basın; şema, harmanlama ve ana işlemler yan etkisiz sınanır. ✔ tamam, ⚠ uyarı, ✖ hata. ✖ görürseniz satırı BT'ye iletin."));
C.push(h2("2.3 Ekranı büyütmek / küçültmek"));
C.push(p("Yazılar küçükse **Ctrl +** / **Ctrl –** ile yüzde %50–%200 arasında yakınlaştırabilirsiniz; **Ctrl 0** %100’e döner. Ayarlar › Görünüm’deki “Ekran yakınlaştırma” seçicisi de aynı işi yapar (%85 ve %95 dahil); yanındaki kutuya 50–200 arası yüzdeyi elle yazıp **Uygula**’ya basabilirsiniz. Seçiminiz bir sonraki açılışta hatırlanır."));
C.push(...img("07_ayar_gorunum","Ayarlar › Görünüm: ekran yakınlaştırma ve yazı tipi boyutları."));

C.push(h2("2.4 Tema (görünüm)"));
C.push(p("Ayarlar › Görünüm › **Tema** bölümünden görünümü seçersiniz. Hazır temalar: **Çelik** (klasik, düz), **Gök Mavi**, **Buzul** (açık cam), **Gece Camı** (koyu, mor-macenta), **Gün Batımı** (sıcak, turuncu-pembe) ve **Okyanus** (koyu turkuaz). Cam temalarda sol menü, butonlar, tablo, satır düğmeleri, özlük kartı üst bandı, sekmeler ve pencereler tema renklerine göre cam görünümlüdür. Seçim yalnız sizin hesabınız içindir. Bilgisayar yavaşsa **Cam efektini kapat** ile bulanıklığı kaldırabilirsiniz; yazdırma ve PDF çıktıları temadan etkilenmez."));
C.push(...img("16_tema_ayar","Ayarlar › Görünüm › Tema seçimi."));
C.push(...img("17_tema_gok","Gök Mavi teması (genel analiz)."));
C.push(...img("18_tema_gece","Gece Camı teması (personel listesi)."));
C.push(...img("19_tema_gunbatimi","Gün Batımı teması (personel listesi)."));
C.push(p("**Yönetici** ayrıca: **Seçili temadan yeni tema** ile kopya oluşturup 14 rengi, üç zemin rengini, cam açık/kapalı, köşe yuvarlaklığı, bulanıklık ve kart opaklığını değiştirebilir (değişiklik anında görünür; Vazgeç geri alır). **Seçili temayı düzenle** ve **Sil** yalnız özel temalarda vardır; hazır temalar değiştirilemez. **Seçiliyi kurum varsayılanı yap** ile tema seçmemiş herkes o temayla açılır."));
C.push(h2("2.5 Bağlantı paneli (sol alt)"));
C.push(p("Sol alttaki yeşil panel sunucu durumunu gösterir (Bağlandı / Kaydediliyor / Hata). Başlığından tutup **ekranın istediğiniz yerine sürükleyebilirsiniz**; konumu hatırlanır, başlığa çift tıklayınca sol alta döner. Kenar ve köşelerinden tutup **boyutunu değiştirebilirsiniz**. Düğmeler: **📌** konumu kilitler (iğneyi kaldırana kadar taşınmaz ve boyutlanmaz; yönetici iğnelerse bu konum tüm kullanıcılar için açılış konumu olur, iğneyi kaldırınca kurum konumu da kalkar), **+ / –** ayrıntıyı açar veya daraltır; panel daraltılmışken sürümün yanındaki **↻** düğmesi sunucudan yeniler."));
C.push(h2("2.6 Kurum varsayılanı"));
C.push(p("Yönetici, Ayarlar › Görünüm › **Kurum varsayılanı yap…** ile seçtiği ayarları herkes için başlangıç değeri yapar. Açılan pencerede **Tema, Yazı tipleri, Yazı boyutları, Ekran yakınlaştırma** onay kutularıyla seçilir; yalnız işaretlenenler kaydedilir, işaretlenmeyenlere dokunulmaz. **Seçilenleri varsayılandan kaldır** ile geri alınır."));
C.push(p("Her kullanıcı kendi oturumunda bu ayarları değiştirebilir; kişisel tercih kurum varsayılanının önündedir. **Kurum varsayılanına dön** düğmesi kişisel tercihleri siler."));
C.push(h1("3. Genel analiz"));
C.push(p("Uygulama açılınca ilk bu ekran gelir. Üstte toplam ve aktif çalışan sayıları, bekleyen bilgi talepleri; altında “Dikkat edilecekler” kartları (eksik TC, doğum tarihi, fotoğraf vb.) bulunur. Kartlara tıklayınca ilgili kişiler listelenir; kart rozeti ile açılan liste aynı sayıdadır. Profil fotoğrafı olmayıp belgelerinde görsel “Vesikalık” bulunan kişi varsa ayrıca bir kart çıkar; karta tıklayınca vesikalıkları önizleyip toplu olarak profil fotoğrafı yapabilirsiniz (Veri sağlığı’nda da aynı kontrol vardır)."));
C.push(b("**Organizasyon dağılımı:** Birimlere göre sayılar. Bir birime tıklayarak içine inilir."));
C.push(b("**Bu ay:** Doğum günleri ve işe giriş yıldönümleri."));
C.push(b("**Sayaç kartlarını yeniden sıralama:** Üstteki sayaç kartlarını (Toplam çalışan, Aktif, Ek bilgi talebi vb.) tutup başka bir kartın üzerine bırakarak sıralayın; klavyeyle kartta Alt+←/→ kullanılır. Sıra bu bilgisayarda hatırlanır; “Sırayı sıfırla” varsayılana döner. Alttaki bölümler (Dikkat edilecekler, Organizasyon dağılımı, Bu ay, MSB listesi) sabittir."));
C.push(b("**MSB takip listesi:** MSB numarası olmayan, tarihi yok ya da süresi dolmuş/yakın kişiler."));
C.push(...img("01_genel","Genel analiz ekranı."));

C.push(h1("4. Personel listesi"));
C.push(p("Tüm personeli tablo olarak gösterir. Başlıklar ve tüm değerler ortalanmıştır."));
C.push(...img("01b_liste","Personel listesi."));
C.push(b("**Sıralama:** Sütun başlığına tıklayın; tekrar tıklayınca ters çevrilir (▲/▼)."));
C.push(b("**Filtreler:** Bölüm, Unvan, Durum, Masraf yeri. **Ayrılan personel varsayılan olarak hiçbir listede görünmez** (liste, albüm, analiz kısayolları, kayıtlı filtreler); görmek için Durum kutusundan “Ayrılan” veya “Tümü (ayrılanlar dahil)” seçilir. Seçimler sırayla daralır; “Kayıtlı filtreler” sık kullandığınız bileşimi saklar."));
C.push(b("**Ayrılanlar:** Ayrılan personel varsayılan olarak sayaç ve analizin dışındadır; filtreden görülebilir."));
C.push(b("**Sütunlar:** “Sütunlar” düğmesiyle hangi sütunların görüneceğini seçersiniz; menü her işaretlemede açık ve kaydırma konumunda kalır."));
C.push(b("**Sütun başlığı menüsü (Excel tarzı):** Her başlıktaki ▾ düğmesi menü açar. Yazı sütunlarında A → Z / Z → A, sayı sütunlarında küçükten büyüğe / büyükten küçüğe, tarih sütunlarında eskiden yeniye / yeniden eskiye sıralayabilirsiniz. Altındaki değer listesinden istediklerinizi işaretleyip “Uygula” dersiniz (üstteki kutuyla değerlerde arama yapılır; “(Boş)” boş kayıtları seçer). Filtreli sütunun düğmesi sarı olur ve listenin üstünde bir çip görünür; çipe tıklayınca filtre kalkar. Diğer filtreler ve arama değer listesine yansır. Hassas alanlar maskeliyken değer listesi gösterilmez, yalnız sıralama yapılır. Menü, en uzun değere göre kendiliğinden genişler; uzun adlar okunmuyorsa menünün sağ alt köşesinden sürükleyerek büyütebilirsiniz (seçtiğiniz genişlik hatırlanır)."));
C.push(b("**Sayfa boyutu:** Alt kısımdan seçilir (ör. 50); sayfalar arasında geçiş aynı yerdedir."));
C.push(b("**Seçim ve toplu işlem:** Soldaki kutularla birden çok kişi seçilir; yetkiniz varsa toplu bilgi talebi gönderilebilir."));
C.push(b("**Kişiyi açmak:** Satıra tıklayın; özlük kartı açılır."));

C.push(h1("5. Özlük kartı"));
C.push(p("Bir kişinin tüm bilgisi sekmeler halinde tek pencerededir. Üstte fotoğraf, ad, sicil ve birim; sağda **Düzenle**, **Ek bilgi talep et**, **Ayrılış kaydet**, **Sil** düğmeleri (yetkiye göre)."));
C.push(...img("06_kart","Özlük kartı (Temel ve iletişim sekmesi)."));
C.push(h2("5.1 Sekmeler"));
C.push(p("Varsayılan sekmeler: Temel ve iletişim, Kişisel ve sağlık, Savunma sanayii/güvenlik/seyahat, Eğitim ve şirket deneyimi, Bilişim ve finans varlıkları, Belgeler, Değişiklik geçmişi ve (tanımlıysa) Ek bilgiler. Sekme adlarını, sırasını ve hangilerinin görüneceğini yönetici Ayarlar › Özel alanlar › Kart sekmeleri bölümünden değiştirir."));
C.push(h2("5.2 Hassas alanlar"));
C.push(p("TC kimlik, adres, sağlık gibi alanlar maskelidir (••••). **Göster** bağlantısına bastığınızda değer açılır ve bu işlem işlem günlüğüne yazılır. “Hassas alanları dahil et” kutusu yazdırma ve Word çıktısında bu alanların da basılıp basılmayacağını belirler."));
C.push(h2("5.3 Düzenleme"));
C.push(n("**Düzenle**’ye basın; alanlar yazılabilir olur.","n3"));
C.push(n("Değerleri girin. Hatalı biçimler (ör. TC numarası, tarih) uyarı verir.","n3"));
C.push(n("**Kaydet**’e basın. Değişiklik sunucuya yazılır ve “Değişiklik geçmişi” sekmesine (kim, ne zaman, eski/yeni değer) işlenir.","n3"));
C.push(h2("5.4 Fotoğraf"));
C.push(p("Fotoğrafa tıklayarak yüklenir ya da değiştirilir; 3:4 dikey oranda kırpma penceresi açılır. Fotoğraf veritabanında saklanır; yüksek çözünürlük korunur."));
C.push(h2("5.5 Belgeler"));
C.push(p("Belgeler sekmesinde belge türleri (Diploma, Sertifika, Sözleşme, Kimlik, Sağlık raporu vb.) kart olarak görünür; yüklü olanlar işaretlidir, eksikler doluluk halkasında yansır."));
C.push(b("**Yükleme:** Türün kartına dosya sürükleyin ya da seçin (PDF ve resim)."));
C.push(b("**Yeni sürüm:** Aynı türe yeniden yükleyince son 3 sürüm saklanır; “Geçmiş” penceresinden eskiler görülür."));
C.push(b("**Önizleme:** Karta tıklayınca belge uygulama içinde açılır."));
C.push(b("**Yeniden adlandır:** Belge adı standart biçime (tür numarası + ad) çevrilebilir; toplu yeniden adlandırma Ayarlar › Belge kontrol listesindedir."));
C.push(b("**Sil:** Yetkili kullanıcı belgeyi siler; işlem günlüğe yazılır."));
C.push(note("Belge ve fotoğraflar dosya olarak değil, veritabanında saklanır. Boyut sınırları Ayarlar › Kurallar ve eşikler’de yazılıdır."));
C.push(h2("5.6 Yazdır / Word"));
C.push(p("Kartın altındaki **Yazdır / PDF** ve **Word’e aktar** düğmeleri kişi bilgi formunu üretir."));

C.push(h1("6. Personel albümü"));
C.push(p("Fotoğraflı kart görünümüdür; sayfa başına 8, 12 gibi kart seçilir. Gruplama (ör. Bölüm), kapsam (aktif personel) ve kartta gösterilecek alanlar (Bölüm etiketi, Sicil no, Unvan, Dahili, GSM vb.) soldan seçilir. Albüm **PDF’e aktar** ya da **Yazdır** ile çıktı verir; çift taraflı yazdırmaya uygun seçenek de vardır."));
C.push(...img("02_album","Personel albümü ve seçenekleri."));
C.push(h2("6.1 Sol panel: Gruplar, Görünüm, Yazı & PDF"));
C.push(p("Sol panel üç sekmedir. **Gruplar:** albümdeki grupların listesi; benzer adlı grupları **✨ Otomatik öner** ile bulup birleştirebilir, kutucuklarla birkaç grubu seçip hedef ad yazarak **Birleştir**, çift tıklayarak grup adını değiştirebilir, ↑/↓ ile sıra verebilir, **Albümden çıkar** ile bir grubu çıktıdan düşürebilirsiniz. **↶ Geri al** son işlemi, **Birleştirmeleri sıfırla** hepsini geri alır. **Görünüm:** kapsam, gruplama, sayfa başına kart, alanlar, kompakt satır, boş kart çerçevesi ve başlıkta alt birimleri gösterme. **Yazı & PDF:** yazı tipleri, çift taraflı, PDF ve Yazdır."));
C.push(p("**Birleştirmeler hatırlansın mı?** “Yalnız bu bilgisayarda” seçilirse yalnız sizin bilgisayarınızda saklanır; “Tüm yöneticiler için” seçilirse ortak ayara yazılır ve diğer yöneticiler de aynı birleştirmeleri görür. Sağ üstteki **grup atlama** listesi, **− / + / Sığdır** ve **Paneli gizle** önizlemede gezinmeyi kolaylaştırır."));

C.push(h1("7. Bilgi talepleri ve güncelleme"));
C.push(p("Eksik bilgi için kişilerden bilgi istemek ve personelin gönderdiği güncelleme taleplerini onaylamak aynı ekrandadır."));
C.push(...img("04_talep","Bilgi talepleri ve güncelleme ekranı."));
C.push(h2("7.1 Bilgi talebi göndermek"));
C.push(n("Kişinin kartında **Ek bilgi talep et**’e basın (ya da listede birden çok kişi seçip **Toplu talep…**).","n4"));
C.push(n("İstenen alanları ve notu girin, alıcı e-posta adresini kontrol edin.","n4"));
C.push(n("Uygulama, bilgisayarda klasik Outlook açıksa Outlook’ta taslak açar. Outlook kapalı ya da yoksa talep yine kaydedilir; Excel ve .eml dosyası indirilir.","n4"));
C.push(n("Talep **Açık talepler** sekmesinde görünür. Süresi geçenler **Süresi geçenler** sekmesine düşer; **Hatırlat** ile yeniden e-posta hazırlanır.","n4"));
C.push(n("Kişi yanıtını e-postayla gönderdiyse **Yanıt yükle** ile dosya içe aktarılır; talep **Tamamlanan**’a geçer.","n4"));
C.push(h2("7.2 Onay bekleyenler"));
C.push(p("Personelin kendi kartından gönderdiği güncellemeler (onaylı hakla verilmişse) yöneticiye düşer. Ekranın üstündeki sekmelerde **İptal**\u2019in yanındaki **Onay bekleyenler** sekmesine geçin. Sekme üzerindeki ve sol menüdeki **kırmızı rozet** bekleyen kayıt sayısını gösterir; yeni talep gelince kendiliğinden güncellenir."));
C.push(...img("05_onay","Onay bekleyenler sekmesi (bekleyen yoksa boştur)."));
C.push(b("Her talepte alan, eski değer ve yeni değer yan yana görünür."));
C.push(b("**Onayla** değeri karta yazar; **Reddet** talebi kapatır. Fotoğraf ya da belge talepleri önizlemeyle açılır."));
C.push(b("Onaysız düzenleme hakkı verilen alanlar doğrudan kaydedilir; yalnız değişiklik günlüğüne işlenir."));

C.push(h1("8. İçe aktar, dışa aktar, toplu çıktı"));
C.push(b("**İçe aktar:** Excel dosyasındaki personeli veritabanına alır. Önce önizleme gösterilir; eşleşmeyen sütunlar ve mükerrer kayıtlar işaretlenir, onay verince yazılır."));
C.push(b("**Dışa aktar:** Seçili ya da tüm liste Excel olarak indirilir. Hassas alanlar yalnız yetkiliyse ve seçilirse eklenir."));
C.push(b("**Liste kontrolü:** “Veri sağlığı” penceresinin altındaki “Liste kontrolü…” düğmesine basın. Şirket veritabanından aldığınız bölüm listesini (Sicil, Ad Soyad, Bölüm) yapıştırın ya da dosya olarak yükleyin, sütunları kontrol edip “Karşılaştır”a basın. “Özlük’te yok” başlığındaki kişiler için satırdaki “Hızlı kayıt” düğmesi sicil ve adı dolu bir hızlı kayıt penceresi açar; e-postayı girip kaydedin. Yeni başlayanlara gerçek sicil verildiyse “Geçici sicil” başlığındaki “Sicili güncelle” düğmesiyle uydurma sicil (örn. 10001) gerçek sicille değiştirilir; geçici sayılan değer, penceredeki “Geçici sicil ≥” kutusundadır. “Listede yok” (ayrılmış olabilir), “Ad farklı” ve “Birim farklı” başlıkları bilgi içindir. Sonuç Excel olarak indirilebilir."));
C.push(b("**Telefon rehberi (yalnız yönetici):** Dışa aktar penceresinde “Telefon rehberi” biçimini ve kapsamı seçin. Ad, GSM, dahili, internet e-postası, adres, birim (müdürlük/birim), unvan sunucudan kendiliğinden gelir; iş telefonu (+90 312 592 10 00, dahiliyle birleşir) ve şehir (Ankara) hazır gelir. Ev telefonu, web, grup, not gibi sunucuda olmayan alanları tablonun üst satırına (tüm kişilere) ya da satırdaki kutuya (yalnız o kişiye) yazın; yazdıklarınız yalnız o oturumda tutulur. Sonra “.vcf indir”, “Outlook CSV” veya “Google CSV” düğmesine basın. “Ada başa ekle” kutusuna yazdığınız ön ek (örn. Asel KYD) tüm adların önüne eklenir (Asel KYD Murat ÜNAL). “Google Kişiler uyumlu” seçeneği (varsayılan açık) dahiliyi ana numaraya virgülle birleştirmez, ayrı iş telefonu satırı yazar; Google Kişiler’e .vcf yüklerken açık bırakın. Denetim satırı eksik/hatalı telefon ve e-postaları gösterir."));
C.push(b("**Bölüm ön ekleri (telefon rehberi):** Rehber penceresindeki **Bölüm ön ekleri** ağacı organizasyon şemasını açılır liste olarak gösterir (düzey etiketi ve kişi sayısıyla). Bir birimin sağındaki kutuya ön ek yazın (örn. `ASEL KYD`): altındaki tüm birimler bunu devralır; alt birime başka ön ek yazarsanız o birim ve altı onu kullanır. Rehberde ad `ASEL KYD MURAT ÜNAL` biçiminde görünür; tüm kişiler tek dosyada ve aynı grupta çıkar. Soldaki **tik** kaldırılan birimin kişileri rehbere hiç eklenmez. Ön eki olmayan birimde “Ada başa ekle” kutusundaki ortak ön ek kullanılır. Ön ekler ve tikler ortak ayara kaydedilir, bir sonraki açılışta hazır gelir. Tablodaki **Rehberdeki ad** sütunu sonucu önceden gösterir."));
C.push(b("**Ayrılanları dahil et (telefon rehberi):** Seçenekler bölümündeki kutu varsayılan olarak işaretsizdir; işten ayrılmış personel rehbere eklenmez. İşaretlerseniz ayrılanlar da listeye ve dosyaya girer."));
C.push(b("**Toplu çıktı:** Seçilen kişiler için toplu çıktı hazırlar."));
C.push(b("**Toplu belge yükleme:** Dosya adından kişi ve belge türünü eşleştirir (ör. sicil + tür numarası); önizlemeyi onaylayınca yükler. Ayarlar › Belge kontrol listesi ve kartın Belgeler sekmesinden açılır."));
C.push(b("**Kişi bazlı belge indirme:** Personel kartı › Belgeler sekmesindeki “⬇ Belgeleri indir (.zip)” düğmesi yalnız o kişinin belgelerini tek zip olarak indirir (dosyalar `Tür.pdf` biçiminde, zip adı kişinin adı ve siciliyle). Liste ekranında işaretlediğiniz kişiler için “Belgeleri indir (.zip)”, ya da Toplu belge işlemleri › Toplu indirme penceresinde “Kişi seç” kutusuyla bir veya birden çok kişi eklenir; kişi seçilmezse kapsamdaki herkesin belgeleri indirilir (Birim/Ad Soyad (sicil)/Tür düzeninde)."));
C.push(note("İçe aktarma ve toplu işlemler geri alınmaz. Önemli bir toplu işlemden önce Yedekler menüsünden yedek alın."));

C.push(h1("9. Veri sağlığı, yedekler, işlem günlüğü"));
C.push(b("**Veri sağlığı:** Mükerrer sicil/TC, geçersiz tarih gibi sorunları listeler; yerinde düzeltme, yoksayma ya da birleştirme yapılır."));
C.push(b("**Yedekler:** Yedekleme işlemleri (yetkiye bağlıdır). Sunucu yedeği ayrıca BT tarafından da alınır."));
C.push(b("**İşlem günlüğü:** Kimin, ne zaman, neyi gördüğü/değiştirdiği (hassas alan gösterme, belge görüntüleme, ayar değişikliği, kullanıcı ekleme/kaldırma). Günlüğü sunucu yazar; kullanıcı silemez ya da değiştiremez."));

C.push(h1("10. Ayarlar (yönetici)"));
C.push(p("Ayarlar penceresi sekmelerden oluşur. Değişiklikler **Kaydet** ile sunucuya yazılır ve diğer kullanıcılar bir süre içinde (yaklaşık 20 sn) yeni ayarı alır."));
C.push(tbl([2600,6760],[["Sekme","Ne için"],["Görünüm","Ekran yakınlaştırma, yazı tipi ve boyutları, kendi adınız."],["Organizasyon ve sayaç","Organizasyon şeması, tanımsız bölümlerin şemaya bağlanması, sayaç dışı bırakılacak birimler."],["Kullanıcılar ve güvenlik","Hassas veri maskesi, kullanıcılar ve yetkiler, asgari uygulama sürümü, acil kapatma."],["Özel alanlar","Ek alanlar, personel hakları, kart sekmeleri ve görünürlük."],["Bilgi talebi","Talep e-postası şablonu."],["Durum grupları","Durumların (aktif, ayrılan vb.) gruplanması."],["Belge kontrol listesi","Belge türleri, zorunluluk, süre, toplu yükleme ve adlandırma."],["Takvim aktarımı","Doğum günü ve süre uyarılarını takvim dosyasına (.ics) aktarma."],["Kurallar ve eşikler","Uyarı süreleri, boyut sınırları, liste sınırları."]]));
C.push(sp());
C.push(h2("10.1 Organizasyon ve sayaç"));
C.push(p("Birim ağacını burada kurarsınız. Personel kaydında yazılı ama şemada karşılığı olmayan bölümler **Tanımsız bölümler** tablosunda listelenir: her satırda mevcut değer, kişi sayısı ve bir hedef düğüm seçici vardır. Hedefi seçip **Şemaya Bağla**’ya basın."));
C.push(p("**Personel sayacı ve analiz** bölümünde “Şemaya bağlı olmayanları sayma” ve “Sayılmayan birimler” ile kişileri sayaçtan çıkarırsınız. Bunların altındaki **Sayılmayan birimleri Genel analiz ve Veri sağlığına dahil et** kutusu işaretliyse bu birimler sayaca girmez ama Genel analiz rakamlarında ve Veri sağlığı taramasında yer alır; işaretli değilse üçünün de dışında kalır. Altta “Analiz kapsamı” satırı kaç kişinin kapsamda olduğunu gösterir."));
C.push(...img("08_ayar_org","Organizasyon şeması ve sayaç ayarları."));
C.push(h2("10.2 Kullanıcılar ve güvenlik"));
C.push(...img("09_ayar_guvenlik","Güvenlik ayarları."));
C.push(b("**Hassas veri:** Maskeleme açıkken TC, sağlık, adres gibi alanlar maskeli gelir; gösterme günlüğe yazılır."));
C.push(b("**Asgari uygulama sürümü:** Eski sürüm exe’lerin bağlanmasını engeller. Yeni sürümü dağıttıktan sonra eskileri kapatmak için yükseltin."));
C.push(b("**Acil kapatma:** Yönetici dışındaki herkesi uygulamadan çıkarır; açıkken yeni giriş yapılamaz. Olağanüstü durum içindir."));
C.push(h2("10.3 Özel alanlar"));
C.push(p("Standart alanların dışında ek bilgi alanları tanımlanır. Her alan için tür, yer (sekme), zorunluluk ve **personel hakkı** seçilir:"));
C.push(tbl([2200,7160],[["Personel hakkı","Anlamı"],["Gizli","Personel kendi kartında görmez."],["Kilitli (salt okunur)","Görür, değiştiremez."],["Onaylı","Değiştirebilir; yönetici onayından sonra kaydolur."],["Onaysız","Değiştirir ve değişiklik doğrudan kaydolur."]]));
C.push(sp());
C.push(p("Aynı sekmede **Kart sekmeleri** tablosu vardır: sekmeleri yukarı/aşağı taşıyabilir, adını değiştirebilir, pasife alabilirsiniz. Tablonun altındaki **Hangi durum ve birimlerde görünsün** bölümü, bir sekmenin ya da alanın hangi personel durumu ve birimi için görüneceğini belirler. Görünürlüğü kaldırılan alan, personelin kendi kartında ve “Bilgilerimi güncelle” formunda da görünmez."));
C.push(...img("10_ayar_ozelalan","Özel alanlar ve kart sekmeleri."));
C.push(h2("10.4 Belge kontrol listesi"));
C.push(p("Belge türlerini ekler, sıralar, zorunlu/süreli olarak işaretler, pasife alır ya da siler. “Yeniden adlandır” ile mevcut belgelerin adları standartlaştırılır."));
C.push(...img("11_ayar_belge","Belge türleri."));
C.push(h2("10.5 Kurallar ve eşikler"));
C.push(p("MSB süresi uyarı günü, otomatik kilit süresi, yeni personel yaş sınırı, fotoğraf ve belge en büyük boyutları, kayıt başına en çok belge ve özel alan sayısı gibi değerler burada düzenlenir."));
C.push(...img("12_ayar_kural","Kurallar ve eşikler."));

C.push(h1("11. Kullanıcılar ve yetkiler"));
C.push(p("Ayarlar › Kullanıcılar ve güvenlik › **Kullanıcılar ve yetkiler…** (yalnızca tüm kurum kapsamlı yönetici)."));
C.push(...img("13_kullanicilar","Kullanıcılar ve yetkiler."));
C.push(b("**+ Kullanıcı ekle:** Windows hesabı (ALAN\\kullanici), rol, kapsam (tüm kurum ya da bir birim) ve gerekirse tek tek özel yetkiler verilir."));
C.push(b("**Toplu ekle:** Birden çok hesabı aynı rolle ekler (en çok 200)."));
C.push(b("**Düzenle:** Rol, kapsam, aktiflik ve özel yetkiler değiştirilir."));
C.push(b("**Kaldır:** Kaydı listeden siler (özel yetkileriyle birlikte). Kişi personel listesinde kullanıcı adıyla kayıtlıysa bir sonraki girişinde yalnız Personel yetkisi kendiliğinden açılır."));
C.push(note("Güvenlik kuralları: kendi hesabınızı değiştirip kaldıramazsınız; sistemde en az bir etkin, tüm kurum kapsamlı yönetici kalmak zorundadır. Her değişiklik işlem günlüğüne yazılır."));

C.push(h1("12. Personel hesabı (kendi kartı)"));
C.push(p("Personel rolüyle girenler sol menü yerine yalnızca kendi özlük kartını görür."));
C.push(...img("14_personel_kart","Personelin kendi kartı."));
C.push(b("Yönetici tarafından **gizli** yapılan alanlar ve görünürlüğü kapatılan sekmeler görünmez."));
C.push(b("Ekran uzunsa sağdaki çubukla aşağı kaydırılır."));
C.push(b("**Bilgilerimi güncelle** düğmesi kart başlığındadır."));
C.push(h2("12.1 Bilgilerimi güncelle"));
C.push(...img("15_personel_form","Bilgilerimi güncelle formu."));
C.push(n("**Bilgilerimi güncelle**’ye basın. Yalnızca değiştirme hakkı verilmiş alanlar listelenir.","n5"));
C.push(n("Değerleri girin. Alan **onaylı** ise yöneticiye talep olarak gider; **onaysız** ise doğrudan kaydolur.","n5"));
C.push(n("**Gönder**’e basın. Gönderilen ve doğrudan kaydedilen alan sayısı bildirilir.","n5"));
C.push(n("Yönetici onaylayınca ya da reddedince talebin sonucu güncellenir.","n5"));
C.push(p("Yönetici sizden fotoğraf ya da belge istediyse karttaki ilgili talep kutusundan dosyayı yükleyin; onaya gider."));

C.push(h1("12A. Satın Almalar (yönetici ve İK)"));
C.push(p("Satın alma kayıtları (SAT) soldaki **Satın Almalar** menüsündedir. Menüyü yalnız yönetici ve İK görür; **ekleme, düzenleme, kopyalama, silme ve havuz yönetimini yalnız yönetici** yapar, İK yalnız görür ve yazdırır."));
C.push(...img("20_sat_liste","Satın Almalar: kayıt listesi, özet kartları ve yönetici düğmeleri."));
C.push(b("**Liste:** üstteki kutu tüm sütunlarda arar (Türkçe harf duyarsız). **Gelişmiş Filtre** tarih aralığı, bölge, sorumlu personel, onaycı ve “SAT emri boş” süzgeçleri verir. Üstteki kartlar (kayıt, para birimi toplamları, SAT emri eksik, reddedilen) tıklanınca listeyi süzer. Sütun başlığına basınca sıralanır."));
C.push(b("**Detay:** satıra basınca açılır; açıklama, tüm alanlar ve düzenleme geçmişi görünür. **Yazdır** çıktıya düzenleme geçmişini isteğe bağlı ekler."));
C.push(h2("12A.1 Yeni satın alma, düzenleme, kopyalama"));
C.push(...img("21_sat_form","Yeni satın alma formu."));
C.push(n("**+ Yeni Satın Alma**’ya basın; Sorumlu Personel (Özlük personel listesinden) ve Firma zorunludur. Personel seçilince sicil, telefon, e-posta, masraf yeri ve ana hesap dolar.","n6"));
C.push(n("Listede olmayan bölge, tür, şehir gibi değerler “+ Yeni ekle…” ile yazılır ve havuza eklenir.","n6"));
C.push(n("Kaydı değiştirmek için satırdaki **✎**’ya basın; kaydederken isterseniz not yazın. Değişen her alan düzenleme geçmişine satır satır işlenir.","n6"));
C.push(n("Eski bir satın almadan yenisi için **⧉ Kopyala ve Düzenle**: tarihler bugüne alınır, SAT/SAS/Ek SAT emri ve red nedeni boşaltılır; **Ekle** ile yeni kayıt olur, eskisi değişmez.","n6"));
C.push(n("Başka yönetici aynı kaydı değiştirmişse kaydetme reddedilir; liste yenilenir, değişikliği yeniden yapın.","n6"));
C.push(h2("12A.2 Havuzlar"));
C.push(p("**Havuzları Yönet** SAT Bölgesi, SAT Türü, Ölçü Birimi, Şehir, Para Birimi ve Merkezi Satınalma SRM listelerini düzenler. Havuzdan değer silmek mevcut kayıtları değiştirmez. Personel listesi Özlük personelinden gelir, burada yönetilmez."));

C.push(h2("12A.3 Excel, içe aktarma ve mükerrer SAT"));
C.push(b("**⬇ Excel'e Aktar:** listede görünen (süzülmüş) kayıtları Excel dosyası olarak indirir; yönetici ve İK kullanır."));
C.push(b("**İçe Aktar (yönetici):** eski `satinalma.db` dosyasını (kayıtlar, düzenleme geçmişi, havuzlar) ya da Excel/CSV dosyasını seçin. Önizlemede kaç kayıt bulunduğu ve kaçının sunucuda zaten olduğu görünür; aynısı olanlar varsayılan atlanır. **Aktar**’a basmadan hiçbir şey yazılmaz."));
C.push(b("**Mükerrer SAT (yönetici):** aynı SAT emri birden fazla kayıtta geçiyorsa gruplar. Her grupta ana kaydı ve farklı değerli alanlardan hangisinin kalacağını seçip **Birleştir** deyin; diğer kayıtlar silinir, elenen değerler düzenleme geçmişine yazılır."));
C.push(b("**İsimleri Düzelt (yönetici):** Sorumlu Personel ve Onaycı adı personel listesindeki yazımdan yalnızca harf büyüklüğü/boşluk bakımından farklıysa (ör. `UMUT SEYHAN` → `Umut Seyhan`) kayıtları listeler. İşaretli kayıtlar **Uygula** ile personel yazımına çevrilir, her değişiklik Düzenleme Geçmişi’ne yazılır. Listede hiç bulunmayan adlara dokunulmaz."));

C.push(h2("12A.4 Silinenler ve geri alma (yönetici)"));
C.push(p("Silinen satın alma kayıtları veritabanından kalkmaz, listeden gizlenir. **Silinenler** düğmesi silinmiş kayıtları, silinme zamanı ve silen kişiyle birlikte gösterir; **Geri al** kaydı listeye döndürür. Her geri alma işlem günlüğüne yazılır."));
C.push(...img("22_sat_silinenler","Silinen Satın Almalar penceresi."));
C.push(b("**Tablo başlığı:** kayıt çoğaldığında liste kendi içinde kayar, sütun başlıkları üstte sabit kalır."));
C.push(h1("13. Sık sorulan sorular"));
C.push(tbl([3300,6060],[["Sorun","Çözüm"],["“Bağlantı ayarı yapılmamış”","Sunucu tanımı bu bilgisayarda yok; yöneticinize başvurun."],["Açıldı ama hiçbir kişi görünmüyor","Kullanıcılar listesinde kaydınız yok ya da kapsamınız dışındasınız. Yöneticiden kayıt isteyin."],["Personel hesabında düzenleme yok","Yönetici ilgili alanlara Onaylı/Onaysız hak vermemiş olabilir; Ayarlar › Özel alanlar."],["Kartta bir alan görünmüyor","Alanın görünürlüğü bu birim/duruma kapalı ya da personel hakkı Gizli olabilir."],["Ayar değişikliğim diğerlerinde yok","Diğer kullanıcılar yaklaşık 20 saniye içinde alır."],["Sonuç tablosunda kayıt eksik","Filtreler ve “ayrılan” dışlaması açık olabilir; filtreleri temizleyin."],["Outlook açılmıyor","Talep yine kaydolur; indirilen .eml/Excel ile elle gönderin."]]));

C.push(h1("14. Sorun giderme (BT için)"));
C.push(b("**Sunucuya bağlanılamadı / “wait operation timed out”:** Bu hata kimlik değil ağ sorunudur (bu bilgisayardan sunucu portuna ulaşılamıyor). Hata ekranındaki **Bağlantıyı sına** düğmesine basın: bilgisayarın ağ bilgisi, ad çözümleme, ping, port bağlantısı, gerekirse yol izleme ve SQL oturumu sırayla denenir. Sonuç kutusunun üstündeki karar nedeni söyler (örn. güvenlik duvarı/VLAN/VPN, DNS, port reddi). **Raporu kopyala** veya **Dosyaya kaydet** ile BT’ye gönderin. Port açık olduğu halde “SQL oturumu” zaman aşımı veriyorsa genellikle hat MTU sorunudur; “Paket boyutu (MTU)” satırı bunu gösterir. Çalışan bir bilgisayarla raporları karşılaştırmak (alt ağ, VPN, Wi-Fi/kablo) sorunu hızla bulur. Yönetici bağlantı formunda da aynı düğme vardır; yazdığınız sunucu bilgisiyle sınar."));
C.push(b("**“Execution Timeout Expired” / “pre-login handshake … wait operation timed out”:** Çoğunlukla istemci ile sunucu arasındaki yolda paket boyutu (MTU) sorunudur. İstemciden `ping -f -l 1400 <sunucu>` komutunu deneyin; başarısızsa yol MTU’su 1428’in altındadır. Ağ birimi yolu düzeltmeli ya da geçici olarak istemcide MTU düşürülmelidir."));
C.push(b("**Bağlantı izni:** Sunucuda `NT AUTHORITY\\Authenticated Users` girişi bağlantı izni verir; veriye erişimi `dbo.kullanicilar` kaydı belirler."));
C.push(b("**Sürüm ve şema:** Ayarlar › Kullanıcılar ve güvenlik içindeki asgari sürüm; sunucuda `SELECT TOP 5 * FROM dbo.sema_surumleri ORDER BY surum DESC;` en son uygulanan şemayı gösterir."));
C.push(b("**WebView2:** Sistemde yüklüyse o kullanılır; yoksa exe yanındaki sabit sürüm. Ağ yolundan çalıştırılırsa yerel kopya kullanılır."));
C.push(p("Hata bildirirken ekranın görüntüsünü ve hata metnini birlikte iletin."));

const doc=new Document({
 features:{updateFields:true},creator:"Özlük",title:"Personel Özlük Bilgi Yönetimi – Kullanma Kılavuzu",
 styles:{default:{document:{run:{font:FONT,size:22}}},paragraphStyles:[
  {id:"Heading1",name:"Heading 1",basedOn:"Normal",next:"Normal",quickFormat:true,run:{font:FONT,size:34,bold:true,color:"1F3A5F"},paragraph:{spacing:{before:360,after:160},keepNext:true,outlineLevel:0}},
  {id:"Heading2",name:"Heading 2",basedOn:"Normal",next:"Normal",quickFormat:true,run:{font:FONT,size:26,bold:true,color:"2D5B8C"},paragraph:{spacing:{before:240,after:100},keepNext:true,outlineLevel:1}}]},
 numbering:{config:[{reference:"bul",levels:[{level:0,format:LevelFormat.BULLET,text:"•",alignment:AlignmentType.LEFT,style:{paragraph:{indent:{left:720,hanging:360}}}}]},
  ...["num1","n2","n3","n4","n5","n6"].map(r=>({reference:r,levels:[{level:0,format:LevelFormat.DECIMAL,text:"%1.",alignment:AlignmentType.LEFT,style:{paragraph:{indent:{left:720,hanging:360}}}}]}))]},
 sections:[{properties:{page:{size:{width:11906,height:16838},margin:{top:1300,right:1273,bottom:1300,left:1273}}},
  footers:{default:new Footer({children:[new Paragraph({alignment:AlignmentType.CENTER,children:[new TextRun({text:"Personel Özlük Bilgi Yönetimi – Kullanma Kılavuzu   |   Sayfa ",size:18,color:"777777"}),new TextRun({children:[PageNumber.CURRENT],size:18,color:"777777"})]})]})},
  children:C}]});
Packer.toBuffer(doc).then(b=>{fs.writeFileSync("../../docs/Kullanma-Kilavuzu.docx",b);console.log("ok")});
