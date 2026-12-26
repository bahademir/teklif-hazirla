# Teklif Hazırla

![Ekran görüntüsü](ekran-goruntusu.png)

Canlı: https://bahademir.github.io/teklif-hazirla/

Serbest çalışanlar için KDV'li fiyat teklifi hazırlayıp PDF olarak kaydetme aracı. Formu doldurdukça A4 önizleme güncellenir. Veriler yalnız tarayıcıda saklanır, sunucuya gönderilmez.

## Özellikler

- Satır ekleme, silme ve sıralama; %0, %1, %10, %20 KDV
- Yüzde ya da tutar olarak indirim; KDV'den önce satırlara oransal dağıtılır
- Tutarlar tamsayı kuruş olarak hesaplanır
- TL, USD, EUR; logo ekleme
- Otomatik teklif numarası (TKL-2026-001)
- Birden çok teklifi saklama, çoğaltma, silme ve geri alma
- Tarayıcının yazdırma penceresiyle PDF
- Dar ekranda Düzenle ve Önizle sekmeleri

Bu belge fatura yerine geçmez.

## Çalıştırma

Derleme ve bağımlılık yoktur. ES modülleri dosyadan açılınca çalışmadığı için küçük bir yerel sunucu gerekir:

```
python -m http.server 8000
```

Ardından http://localhost:8000 adresini açın.

## Testler

Node.js gerekir.

```
npm test
```

## Kod nasıl düzenlendi

- `index.html`: form, A4 kâğıdı ve satır şablonu
- `style.css`: ekran, dar ekran ve yazdırma görünümü
- `src/money.js`: tutar okuma ve biçimlendirme
- `src/quote.js`: satır toplamı, indirim, KDV, teklif numarası ve doğrulama
- `src/storage.js`: localStorage okuma, yazma ve bozuk veriyi ayıklama
- `src/app.js`: formu ve önizlemeyi hesaplara bağlayan arayüz kodu
- `tests/`: hesap ve kayıt testleri

Baha Demir tarafından, Claude Code desteğiyle geliştirildi.
