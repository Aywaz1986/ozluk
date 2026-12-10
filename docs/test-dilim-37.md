# Dilim 37 sınama — Telefon rehberi: bölüm bazlı ön ek
Yeni SQL yok.
1. **Yönetici:** Dışa aktar › Telefon rehberi › kapsam Tüm personel › Devam. Tablonun üstünde **Bölüm ön ekleri** bölümü, müdürlük/birimler ve kişi sayılarıyla listelenir.
2. İki farklı bölümün karşısına `ASEL KYD` ve `ASEL PTKYM` yaz. Tablodaki **Rehberdeki ad** sütunu `ASEL KYD MURAT ÜNAL` biçimine döner; ön eki olmayan bölümdeki kişinin adı değişmez.
3. `.vcf` indir: tek dosya, her kartın `FN` satırı kendi bölümünün ön ekiyle başlar. Outlook ve Google CSV'de de aynı.
4. "Ada başa ekle" kutusuna `GENEL` yaz: ön eki tanımlı bölümler kendi ön ekini, tanımsız bölümler `GENEL` ön ekini alır.
5. **Bölüm düzeyi**'ni "Yalnız müdürlük" yap: liste müdürlük bazına iner (ön ekler bu düzeyin anahtarlarıyla eşleşir).
6. Pencereyi kapat, yeniden aç (aynı düzeyde): girdiğin ön ekler hazır gelir. Başka bir yönetici de aynı ön ekleri görür.
