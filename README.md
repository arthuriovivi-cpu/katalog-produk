# Byar

Katalog 60 lampu yang filternya bekerja seperti sakelar. Pilih "Gantung" atau geser harganya, dan lampu yang tidak cocok langsung padam di dinding. Sisanya berayun ke tempat baru, dan makin sedikit yang tersisa, makin besar tampilannya.

Namanya dari "byar pet", sebutan untuk listrik yang sebentar nyala sebentar mati. Makin banyak lampu yang menyala, makin tebal tulisan "Byar." di pojok kiri atas. Kalau tidak ada yang cocok, semuanya padam dan tulisannya jadi "Pet."

**[Buka katalognya](https://arthuriovivi-cpu.github.io/katalog-produk/)**

<img src="docs/byar.webp" width="912" alt="Memilih lampu gantung, mengganti cat dinding, lalu menarik tali sampai siang" />

HTML, CSS, dan JavaScript murni, tanpa framework dan tanpa dependensi. Semua lampunya dibentuk lewat kode dan digambar dengan WebGL 2. Tidak ada foto dan tidak ada berkas 3D.

## Yang bisa dicoba

- **Saring** menurut jenis, warna cahaya, harga, warna lampu, bahan, terang, dan fitur. Di dalam satu kelompok cukup salah satu yang cocok (kecuali fitur, harus punya semuanya), antarkelompok harus cocok semua.
- **Arahkan kursor ke sebuah pilihan** sebelum menekannya. Lampu yang bakal tersisih langsung meredup.
- **Urutkan**, dan lampunya bergeser di relnya sampai urutannya pas.
- **Ganti halaman** lewat untaian bohlam. Bohlam yang menyala adalah halaman yang sedang dibuka.
- **Ganti cat dinding** untuk melihat cahayanya di warna dindingmu.
- **Tarik tali di pojok kanan atas**, malam berganti siang.
- **Seret lampunya.** Yang bergantung berayun, yang berdiri berputar.
- **Buka satu lampu** untuk meredupkannya, mengatur warna cahayanya, dan menghitung berapa lampu yang dibutuhkan kamarmu.

<img src="docs/hp.webp" width="812" alt="Tampilan di HP: dinding lampu, panel saring, dan rincian lampu" />

## Pilihan disimpan di alamat halaman

Setiap pilihan langsung tertulis di alamatnya, jadi hasil saringan bisa dibagikan, ditandai, dan dimundurkan dengan tombol kembali.

```
?jenis=gantung.meja&harga=200000-750000&urut=murah&hal=2&dinding=pandan
```

| Kunci                              | Isinya                                                |
| ---------------------------------- | ----------------------------------------------------- |
| `jenis`, `warna`, `bahan`, `fitur` | Beberapa nilai dipisah titik                          |
| `kelvin`, `harga`, `lumen`         | Batas bawah dan atas dipisah tanda hubung             |
| `cari`                             | Kata pencarian                                        |
| `urut`                             | `laris`, `terbaru`, `murah`, `mahal`, atau `terang`   |
| `hal`                              | Nomor halaman                                         |
| `dinding`, `suasana`               | Cat dinding, dan `siang` kalau lampu kamarnya menyala |
| `lampu`                            | Lampu yang sedang dibuka                              |

Nilai yang tidak dikenal diabaikan, jadi tautan yang rusak tetap membuka katalognya.

## Cara kerja cahayanya

Dindingnya satu shader ([`wall-painter.js`](js/light/wall-painter.js)). Untuk tiap piksel, terang dari semua lampu di baris itu dijumlahkan dengan hukum kuadrat terbalik. Tudung lampu memotong cahayanya lewat perbandingan jari-jari bukaan dan jarak ke bohlam, dan dari situlah lengkungan terang di atas dan di bawah tudung muncul. Anyaman rotan meninggalkan bayangan garis yang ikut berputar saat lampunya berayun.

Bentuk lampunya dibuat dari garis tepi yang diputar dan pipa yang mengikuti jalur ([`mesh.js`](js/light/mesh.js), [`models.js`](js/light/models.js)). Bahannya punya sifat sendiri: kaca susu ditembus cahaya, logam memantulkan ruangan, kaca berwarna memperlihatkan bohlamnya ([`lamp-painter.js`](js/light/lamp-painter.js)).

Warna cahaya dihitung dari suhunya. 2200 K jadi jingga seperti lilin, 6500 K kebiruan seperti siang hari.

Supaya ringan, layar hanya digambar ulang selama ada yang bergerak, dan dindingnya dilukis di setengah ketajaman layar. Kalau perangkatnya tidak punya WebGL 2, katalognya memakai gambar yang sudah jadi di folder `gambar`.

## Menjalankan di komputer sendiri

Buka foldernya di VS Code, klik kanan `index.html`, lalu pilih **Open with Live Server**. Atau lewat terminal:

```
npx serve .
```

Ujiannya jalan dengan Node 22 ke atas, tanpa memasang apa pun:

```
npm test
```

## Isi folder

| Folder       | Isinya                                                                   |
| ------------ | ------------------------------------------------------------------------ |
| `js/catalog` | Data lampu, saringan, urutan, halaman, dan alamat. Tidak menyentuh layar |
| `js/light`   | Bentuk lampu, warna cahaya, ayunan, dan dua pelukis WebGL                |
| `js/ui`      | Dinding, meja saring, penggeser, untaian halaman, tali, dan rincian      |
| `gambar`     | Gambar jadi untuk perangkat tanpa WebGL 2                                |

Semua lampu, nama, dan harganya karangan, tidak ada yang dijual sungguhan.

Huruf: [Mona Sans](https://github.com/github/mona-sans), lisensi SIL Open Font License 1.1.
