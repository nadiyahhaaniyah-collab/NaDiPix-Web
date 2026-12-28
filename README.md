# NaDiPix

> **Hide Your Message, Protect Your Privacy.**

**NaDiPix** adalah aplikasi steganografi gambar berbasis web yang menyisipkan pesan rahasia ke dalam piksel gambar menggunakan metode **Least Significant Bit (LSB)** dan mengembalikannya secara akurat dari gambar berformat **PNG lossless** dengan verifikasi integritas **CRC32 (`NDP2`)**.

Repository ini berisi **versi web statis (HTML, CSS, JavaScript Canvas API)** yang berjalan 100% di sisi browser dan di-hosting secara online di **Netlify**.

---

## Daftar Link Proyek

| Layanan / Bagian | Tautan | Keterangan |
| :--- | :--- | :--- |
| **Aplikasi Online (TinyURL)** | https://tinyurl.com/nadipix-kelompok2 | Link utama yang dapat langsung dibuka 24 jam. |
| **Hosting Asli (Netlify)** | https://willowy-sunflower-ea412b.netlify.app/ | Alamat hosting statis NaDiPix di Netlify. |
| **GitHub — Versi Web Statis** | https://github.com/nadiyahhaaniyah-collab/NaDiPix-Web | Source code HTML, CSS, dan JavaScript (repo ini). |
| **GitHub — Versi Laravel** | https://github.com/nadiyahhaaniyah-collab/NaDiPix | Source code full-stack Laravel 13, PHP 8.3, PHP GD, & SQLite. |
| **Video Tutorial (YouTube)** | `[Tempel link YouTube di sini]` | Demonstrasi dan panduan penggunaan aplikasi (±4 menit). |

---

## Fitur Utama

- **Encode (Menyembunyikan Pesan):** Mendukung unggahan `PNG`, `JPG/JPEG`, `BMP`, dan `WebP` (maks. 10 MB), indikator kapasitas byte UTF-8 real-time, dukungan teks Bahasa Indonesia & emoji, serta unduhan output **PNG lossless**.
- **Decode (Mengambil Pesan):** Membaca pesan tersembunyi dari file PNG asli hasil encode NaDiPix lengkap dengan verifikasi checksum **CRC32** dan tombol **Salin Pesan**.
- **Validasi Error:** Menolak gambar rusak, format terkompresi saat decode, pesan kosong, pesan melebihi kapasitas, dan gambar polos tanpa header `NDP2`.
- **Autentikasi Akun:** Fitur **Masuk**, **Daftar**, **Keluar**, dan **Lupa Password** dengan password di-hash menggunakan **Web Crypto SHA-256 + salt**.
- **Riwayat Aktivitas:** Mencatat metadata teknis (aksi, nama file, resolusi, ukuran byte/karakter, status integritas, waktu) tanpa menyimpan isi pesan rahasia maupun file gambar.

> **Catatan Penyimpanan:** Karena versi web statis tidak menggunakan server backend/database, seluruh pemrosesan piksel LSB berjalan 100% di browser pengguna (privasi terjaga). Akun dan riwayat disimpan secara lokal di browser masing-masing perangkat (`localStorage`).

---

## Kompatibilitas & Struktur Payload (`NDP2`)

```text
[ Signature "NDP2" (4 byte) ] + [ Panjang Pesan UTF-8 (4 byte) ] + [ CRC32 (4 byte) ] + [ Isi Pesan UTF-8 (N byte) ]
```

- **Urutan pemindaian piksel:** kiri ke kanan, atas ke bawah (`y = 0..height-1`, `x = 0..width-1`).
- **Kanal warna:** `R → G → B` (1 bit LSB per kanal, 3 bit per piksel, MSB-first per byte).
- **Kapasitas maksimum pesan:** `floor((lebar × tinggi × 3) / 8) - 12` byte.
- **Kompatibel penuh** dengan [NaDiPix versi Laravel](https://github.com/nadiyahhaaniyah-collab/NaDiPix) (gambar PNG hasil encode pada satu versi dapat di-decode pada versi lainnya, termasuk dukungan baca format lama `NDPX`).

---

## Teknologi yang Digunakan

- **Frontend:** HTML5, CSS3, Bootstrap 5.3, Bootstrap Icons, JavaScript (ES6+)
- **Pengolahan Gambar:** HTML5 Canvas API
- **Keamanan & Validasi:** Web Crypto API (`SHA-256` + salt) & CRC32 (`IEEE 802.3`)
- **Hosting & Kontrol Versi:** Netlify, TinyURL, Git & GitHub

---

## Struktur Folder

```text
NaDiPix-Web/
├── index.html                  # Halaman utama (Home)
├── encode.html                 # Halaman sembunyikan pesan
├── decode.html                 # Halaman baca pesan tersembunyi
├── history.html                # Halaman riwayat metadata aktivitas
├── about.html                  # Halaman informasi & penjelasan metode LSB
├── login.html                  # Halaman masuk & atur ulang password
├── register.html               # Halaman daftar akun baru
├── assets/
│   ├── css/
│   │   └── nadipix.css         # Tema biru tua, putih, aksen biru/ungu
│   └── js/
│       ├── lsb.js              # Mesin LSB & CRC32 (kompatibel payload NDP2)
│       ├── auth.js             # Autentikasi lokal SHA-256 + salt
│       ├── history.js          # Penyimpanan metadata riwayat
│       ├── app.js              # Navigasi, flash status, toggle password
│       ├── encode.js           # Logika interaksi halaman Encode
│       └── decode.js           # Logika interaksi halaman Decode
└── README.md                   # Dokumentasi & daftar link proyek
```

---

## Cara Menjalankan Secara Lokal

1. Unduh atau clone repository ini.
2. Klik dua kali file `index.html` untuk membuka di browser (atau jalankan lewat server lokal seperti Laragon / VS Code Live Server).

---

## Pengembang

- **Kelompok:** Kelompok 2
- **Mata Kuliah:** KRIPTOGRAFI DAN STEGANOGRAFI (A1)

**Anggota Kelompok:**
1. Ramza Nadra Syaf (`240170124`)
2. Neza Akila (`240170173`)
3. Nafisa Azahra Salsabila (`240170185`)
4. Nadiyah Haaniyah Hasibuan (`240170188`)
5. Fathimah Az Zuhra (`240170193`)
6. Nahwah Azimah (`240170201`)
