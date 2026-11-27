# Paws in Control — Blender

Bu klasördeki betik, ofisin 3D modelini **Blender'ın kendi araçlarıyla sıfırdan** kurar. Hiçbir şey indirmez, internete bağlanmaz.

| Ne kurulur | İçinde |
| --- | --- |
| **Maket** | Mandala ofis: odalar (renkli zeminler ve adlarıyla), duvarlar, masalar, yin-yang bahçe, yürüyüş halkası, dört yol, 640 ağaç, 360 çalı, 16 fener, 8 bank |
| **Ağaçlar** | Ofisteki 6 tür yan yana: zeytin, selvi, fıstık çamı, yuvarlak ağaç, sakura, palmiye |
| **Kadro** | 29 karakter figürü, kıyafetleri, isimleri ve rolleriyle |

Her şey ayrı bir koleksiyonda durur ("Paws in Control — Maket", "— Ağaçlar", "— Kadro"). Betiği tekrar çalıştırırsan yalnızca bu koleksiyonlar yeniden kurulur; senin kendi nesnelerine dokunulmaz.

## 1. Blender açıkken (en kolayı)

1. Blender'ı aç (3.6 ve üstü; 4.x ya da 5.x önerilir).
2. Üstteki **Scripting** sekmesine geç.
3. **Open** → `agent_ofis_blender.py` → **▶ Run Script**.
4. Birkaç saniye sonra maket, ağaç seti ve kadro sahnede olur.

## 2. Komut satırından (pencere açmadan)

```bash
# her şeyi kur ve .glb olarak kaydet
blender -b -P agent_ofis_blender.py -- --glb agent-ofis.glb

# yalnız maket, 3D baskı için tek parça STL (çap ≈ 200 mm)
blender -b -P agent_ofis_blender.py -- --maket --stl agent-ofis-maket.stl

# yalnız kadro, önizleme görüntüsüyle
blender -b -P agent_ofis_blender.py -- --kadro --render kadro.png

# .blend olarak sakla
blender -b -P agent_ofis_blender.py -- --blend agent-ofis.blend
```

| Seçenek | Ne yapar |
| --- | --- |
| `--maket` / `--agaclar` / `--kadro` | Yalnızca bunları kurar (hiçbiri yazılmazsa üçü birden) |
| `--glb dosya.glb` | Kurulanları `.glb` olarak kaydeder (Blender, Unity, Unreal, web) |
| `--stl dosya.stl` | Maketi baskıya uygun tek parça yapar: duvarlar kalınlaşır, yazılar ve küçük süsler çıkar |
| `--cap 200` | STL çapı, milimetre |
| `--render dosya.png` | Cycles (CPU) ile önizleme alır |
| `--blend dosya.blend` | `.blend` olarak kaydeder |

## 3. Ofisin kendisinden .glb almak

3D ofiste sağdaki panelde **📦 3D dışa aktar (.glb)** düğmesi var. Ofisin o anki halini (odalar, tüm eşyalar, ağaçlar, figürler, kediler, köpekler) tek bir `.glb` dosyası olarak indirir. Dosya tarayıcıda hazırlanır ve doğrudan bu bilgisayara iner. Blender'da **File → Import → glTF 2.0** ile açılır.

| | Betik (`agent_ofis_blender.py`) | Ofisten .glb |
| --- | --- | --- |
| Ayrıntı | Sade maket, temiz geometri | Ofisteki her eşya, birebir |
| Düzenleme | Kolay: az ve düzenli nesne | Çok nesne (≈15.000 düğüm) |
| 3D baskı | Var (`--stl`) | Yok |
| Boyut | Birkaç MB | ≈ 20 MB |

## Notlar

- Figürler karakterlerden **esinlenen** özgün figürlerdir; kostüm ya da birebir benzerlik yoktur.
- Betik, 3D ofisteki yerleşimden üretilen veriyi içinde taşır. Ofiste oda ya da ekip değişirse yeni sürümle birlikte güncellenir.
- Betik bu ortamda gerçek Blender ile değil, Blender API'sini taklit eden bir test ortamında uçtan uca çalıştırıldı ve çıkan model görsel olarak kontrol edildi. Blender'da bir hata mesajı görürsen metnini olduğu gibi ilet, hemen düzeltirim.
