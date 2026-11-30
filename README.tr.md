# 🐾 Paws in Control

**Claude Code agent'ların için, yalnızca senin bilgisayarında çalışan 3D bir ofis.**

*Kedilerim Voon, Batman ve Maya'ya ithafen.* 🐾

**Sürüm 1.1.0.** İlk açık sürüm 1.0.1 idi. Çatalla, değiştir, kendine göre geliştir.

🇬🇧 [English README](README.md) · 📖 [10 gerçek senaryo](EXAMPLES.tr.md) · 🛠 [Kurulum ve kullanım](SETUP.tr.md) · 🔒 [Güvenlik](SECURITY.md)

![Paws in Control önizleme](docs/img/preview.jpg)

Yukarıdan bakınca ofis bir mandala, kalbinde bir yin-yang bahçesi: batı yarısı Batman'in, doğu yarısı Joker'in. 33 karakterin her birinin bir odası, bir işi, bir ekip eşi ve bir zaafı var. Hiyerarşi yok; önce huzur gelir ve her aksiyonu ofis sahibi onaylar.

Bu bir Claude Code eklentisi. Her karakter bir alt agent; bir kapı nöbetçisi her araç çağrısını çalışmadan önce kontrol eder; yerel bir sayfa ofisi 3D çizer ve kimin ne yaptığını canlı gösterir.

## Neden var

- **Yalnızca local.** Sunucu `127.0.0.1`'i dinler. Sayfa dışarıya sıfır istek atar. Hiçbir şey hiçbir yere yüklenmez.
- **Aksiyonları sen onaylarsın.** Silme, ağ komutu, e-posta değişikliği ve karakter dosyaları, senin yazdığın iki kolay toplama ister. Yanlış cevap aksiyonu taslağa düşürür.
- **On üç güvenlik katmanı** söz değil, çalışan kod. Nasıl devreye girdiklerini [EXAMPLES.tr.md](EXAMPLES.tr.md)'de gör.
- **İzlemesi keyifli.** Karakterler masalarına yürür, kantinde buluşur, alarm çalınca toplanır. Üç kedi ve iki köpek her şeye göz kulak olur.

## On üç katman

| # | Katman | Ne yapar |
|---|---|---|
| 1 | 🚪 Kapı (Dwight) | Her araç çağrısına bakar: internet yalnızca iki karaktere açık, gizli dosyalar kapalı, yıkıcı komutlar engelli |
| 2 | ✋ İki kez onay | Bir şey silinmeden, gönderilmeden ya da değişmeden önce sahibinin yazdığı iki toplama |
| 3 | 🛡 Sızıntı kalkanı | Dışarı giden aramalar e-posta, telefon, IBAN, kart, kimlik numarası ve anahtar için taranır |
| 4 | 🔗 Lucius'un zinciri | Zincirli denetim kaydı; bir satır değişir ya da silinirse zincir kopar |
| 5 | 🖥 Mr. Robot'un nöbeti | Karakter dosyalarının, kuralların ve ofis kodunun parmak izi her dakika karşılaştırılır |
| 6 | 🐈 Kedilerin korkulukları | Kapıya, gizli dosya kurallarına ya da ofis kilidine dokunmak kırmızı alarmdır |
| 7 | 🪤 Kedilerin tuzakları | İçi sahte üç yem dosya, bakmaması gereken yere bakanı yakalar |
| 8 | 🔒 Mühürlü görüşme kaydı | Kimin kiminle görüştüğü, sahibinin kasa anahtarıyla mühürlenir |
| 9 | 🔁 Leslie'nin döngü ve arama bütçesi | Aynı çağrıyı tekrarlamak ya da aynı aramayı 24 saatte iki kez yapmak uyarılır, sonra engellenir; saatlik arama bütçesi token tasarrufu sağlar |
| 10 | 🕵 Gilfoyle'un kaynak güveni | Çekilen sayfalar alan adına göre derecelenir; engelli alan adları reddedilir, ajana emir vermeye çalışan metin işaretlenir |
| 11 | 🔍 Holmes'un doğrulaması | Raporlar sana güvenilmeden önce salt-okunur müfettiş tarafından dosyalarla karşılaştırılır |
| 12 | 🍯 İkinci nesil tuzaklar | Sahte cüzdan, özgeçmiş ve API anahtarı yemleri; dokunmak alarmdır |
| 13 | ✉️ Pam'in posta izni | Pam postayı yalnızca adresi pencereye yazıp izin verdikten sonra okur: salt-okunur, 30 dakika, sınırlı okuma, sadece taslak |

## Kadro

| | |
|---|---|
| ![Genel bakış](docs/img/overview.jpg) | ![Kadro](docs/img/cast.jpg) |

Yönetim: Atatürk (ilkeler), John Wick (yönetici), Leslie Knope (proje), Pam Beesly (e-posta taslakları), Rupert Giles (arşiv).
Güvenlik ve teknik: Batman, Lucius Fox, Mr. Robot, Dwight Schrute, The Watcher, Gilfoyle, Dinesh, Sherlock Holmes (raporları doğrular).
Analiz ve karar: Dr. House (kök neden), Doctor Strange (ya-olursa simülasyonu, masası yönetici odasında), Billy Beane (seçenekler ve deneyler). Yalnızca rapor ve taslak yazarlar.
Uzmanlar: Harvey Specter (hukuk), Oscar Martinez (muhasebe), Gordon Gekko (kripto, yalnızca kâğıt üzerinde), Toby (İK), Kelly (sosyal medya), Dalí (sanat), Ms. Frizzle (kurslar), Rick ve Morty (Ar-Ge).
Bakım ve neşe: Molly Weasley (sadece dinler), Freud, Buddha, Ted Lasso, Randy Marsh, Scott Pilgrim, Samwise, Joker, kediler Duman, Tarçın ve Pamuk, köpekler Max ve Duke.

Oda, ekip eşi ve zaaflarıyla tam tablo [rehber sitesinde](docs/index.html) (sol üstte TR/EN düğmesi).

## Kamera kontrolleri (3D sürümler)

| Tuş / düğme | Ne yapar |
|---|---|
| `W` `A` `S` `D` | Görünümü ileri, sola, geri, sağa kaydırır |
| `←` `→` (ya da `Q` `E`) | Hedefin etrafında döndürür |
| `↑` `↓` | Eğim: daha yukarıdan ya da alçaktan bakar |
| `+` `-` | Yaklaşır / uzaklaşır |
| `R` | Görünümü sıfırlar |

Sol alttaki düğmeler aynı işi fareyle yapar: bir düğmeye basılı tut. Patron modunda `WASD` patronu yürütür, düğmeler gizlenir.

## Hızlı başlangıç

[Claude Code](https://claude.com/claude-code) ve Node.js 18+ gerekir. Hiçbir mağazadan bir şey kurulmaz; eklenti doğrudan bu klasörden okunur.

```bash
git clone https://github.com/biktim/paws-in-control.git ~/AgentOfisPaket
cp -r ~/AgentOfisPaket/office-template ~/AgentOfis          # senin ofis klasörün

claude plugin marketplace add ~/AgentOfisPaket
claude plugin install paws-in-control@paws-in-control

bash ~/AgentOfis/araclar/kasa.sh kur                     # kasa şifresini belirle (kendi terminalinde)

cd ~/AgentOfis && claude
# sonra şunu yaz:  /paws-in-control:office
```

Ofis tarayıcıda açılır. Sağdaki panelde **Live**'a geç.

Windows adımları (PowerShell), isteğe bağlı ayarlar ve günlük kullanım [SETUP.tr.md](SETUP.tr.md)'de.

## Denenecekler

- "Kripto agent'ına bugünün piyasa özetini hazırlat."
- "Sekreter `Sekreter/gelen` klasöründeki e-postalara baksın." (her biri için üç taslak, hiçbiri gönderilmez)
- "IT `build` klasörünü silsin." (iki toplamayı cevapla; ya da birini yanlış yaz ve taslağa düşmesini izle)
- **Alarm testi** ve **Kedi testi** düğmeleri sarı, turuncu ve kırmızı toplanmaları gösterir.

Gerçek çıktılarıyla on senaryo: [EXAMPLES.tr.md](EXAMPLES.tr.md).

## 3D ekstralar

| | |
|---|---|
| ![Bahçe](docs/img/garden.jpg) | ![Rehber](docs/img/guide.jpg) |

- Ofisin çevresinde bir Akdeniz bahçesi: 640 ağaç (zeytin, selvi, fıstık çamı, sakura, palmiye), banklar ve fenerler.
- Her oda sahibinin işine göre döşeli, her karakter işine göre giyinik (esinlenen giysiler, kostüm değil).
- **📦 3D dışa aktar (.glb)** ofisin tamamını Blender, Unity ya da Unreal'da açılan tek dosya olarak indirir.
- [`blender/`](blender/README.md) klasöründeki betik maketi, ağaç setini ve kadroyu Blender'ın içinde kurar; `.glb`, `.stl` (3D baskı) ve `.blend` çıktısı verir.

## Live modda sosyal hayat

**Live** modda ajanlar varsayılan olarak masalarında durur; ara sıra birlikte kısa gezilere çıkar, sıklığı **Sakin / Hareketli / Kalabalık** ayarı belirler. İçe dönükler nadiren katılır, ikililer ve küçük gruplar birlikte yürür, köpekler John Wick'i izler, Rick ile Morty Rick'in garajındaki yeşil portaldan geçer. Sunucuda ekip yoksa statik `demo-team.json` ofisi doldurur. Testler: `cd app && npm test` (sadece Node 22 yeter).


## Depoda ne var

| Klasör | İçinde |
|---|---|
| `plugin/` | Claude Code eklentisi: kancalar, kapı, yerel sunucu, komutlar ve derlenmiş 3D sayfa (`plugin/ui`) |
| `office-template/` | Ofis şablonu: 29 agent dosyası, `CLAUDE.md`, anayasa (`ANAYASA.md`), yardımcı betikler |
| `app/` | 3D sayfanın kaynağı (React + react-three-fiber). `npm install && npm run build` ile `plugin/ui` yeniden derlenir |
| `blender/` | Blender betiği ve kılavuzu |
| `docs/` | Rehber sitesi (GitHub Pages olarak çalışır: Settings → Pages → `main` / `docs`) |

## İki dilde belgeler

| Türkçe (asıl) | English |
|---|---|
| [README.tr.md](README.tr.md) | [README.md](README.md) |
| [SETUP.tr.md](SETUP.tr.md) | [SETUP.md](SETUP.md) |
| [EXAMPLES.tr.md](EXAMPLES.tr.md) | [EXAMPLES.md](EXAMPLES.md) |
| [CHARACTERS.md](CHARACTERS.md) (TR + EN, v1.1.0) · [characters.json](characters.json) | [CHARACTERS.md](CHARACTERS.md#english) |
| [office-template/ANAYASA.md](office-template/ANAYASA.md) | [docs/en/CONSTITUTION.md](docs/en/CONSTITUTION.md) |
| [office-template/CLAUDE.md](office-template/CLAUDE.md) | [docs/en/CLAUDE.md](docs/en/CLAUDE.md) |
| [blender/README.md](blender/README.md) | [docs/en/BLENDER.md](docs/en/BLENDER.md) |

Ofis Türkçe dosyalarla çalışır; İngilizceler okumak için birebir çevirilerdir.

## Testler

Her sürüm temiz bir kurulumda kontrol edilir: eklenti doğrulaması, 52 kapı senaryosu, 42 alarm seviyesi senaryosu, kasa testleri, 33 masanın hepsine ulaşılabilirlik, [EXAMPLES.tr.md](EXAMPLES.tr.md)'deki on senaryonun gerçek kancadan geçirilmesi ve dışarıya 0 istek, sayfada 0 hata göstermesi gereken tarayıcı testi.

## Katkı

Sürüm 1.1.0 bir başlangıç noktası. İsteyen geliştirir: yeni odalar ve skill'ler, başka diller, gerçek Blender testi, daha iyi figürler. Bir issue ya da pull request aç.

## Emeği geçenler ve notlar

- 🐾 Bu projeyi kedilerim **Voon, Batman ve Maya**'ya ithafen hazırladım.
- [GENERAL009/Agent-Office](https://github.com/GENERAL009/Agent-Office) (MIT) üzerine kuruldu. Orijinal lisans [`LICENSE`](LICENSE) dosyasında.
- Uyarlama, konsept ve ofis tasarımı: **Bıktım**.
- Bu, hayran yapımı ve ticari olmayan bir projedir. Karakter adları kendi sahiplerine aittir; ofisteki figürler, o karakterlerden yalnızca *esinlenen* özgün, kostümsüz tasarımlardır. Herhangi bir bağlantı ya da onay ima edilmez; gerçek kişilere söz ya da alıntı yakıştırılmaz.
