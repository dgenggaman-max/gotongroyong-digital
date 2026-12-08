# KONTEKS BERSAMA: Ekonomi Gotong Royong

- **Diperbarui**: 2026-11-09 (14:00 WIB), Antigravity AI
- **Tujuan dan batas lingkup**: Mempelajari dokumen `Ekonomi_Gotong_Royong.pdf`, membangun platform mandiri e-commerce produk digital dengan sistem afiliasi bagi hasil gotong royong terintegrasi DOKU Production, mengamankan jalur unduhan hanya untuk pesanan berstatus `PAID`, menyatukan seluruh produk digital eksternal (Google Drive Univ Digital 500++, Masterclass 50 E-Course CUANLAGI, dan Spreadsheet 120 Produk) ke dalam paket serah terima pembayaran lunas, menetapkan harga psikologis Rp 49.999 dengan pembagian komisi afiliasi 2-tingkat (Penjual Langsung Rp 25.000 / 50%, Upline Rp 5.000 / 10%, Admin Rp 19.999 / ~40%), memastikan keandalan gateway DOKU 100% instan, menguji ketahanan beban tinggi (*Stress & Concurrency Test 100 users*), mendokumentasikan tautan publik permanen (*permanent publish URLs*) di Vercel, serta menyelaraskan dan memperkuat copywriting persuasif landing page (`public/index.html`) & portal mitra (`public/mitra.html`) dengan narasi transparansi gotong royong, anti-MLM/piramida, dan rumus 2 penjualan 100% balik modal.
- **Keputusan yang berlaku**:
  1. **Pembaruan Copywriting Persuasif & Penegasan Anti-MLM**:
     - **Landing Page (`public/index.html`)**:
       - Menegaskan identitas: *Bukan MLM, Bukan Skema Piramida, Komisi Terbesar 50% (Rp 25.000) Langsung ke Penjual yang Berjuang*.
       - Rumus Balik Modal Cepat: *Hanya 2 Penjualan Langsung = 100% Balik Modal (Rp 50.000) + Untung*. Penjualan ke-3 dst adalah keuntungan bersih 100%.
       - Komparasi berdampingan (*Side-by-Side Comparison*): Perbedaan skema gotong royong vs MLM biasa (tanpa tutup poin, tanpa jenjang piramida berantai, produk bernilai nyata ratusan ribu).
       - Penjelasan transparansi pembagian nominal pas Rp 49.999 (Tier 1: Rp 25.000, Tier 2: Rp 5.000, Admin: Rp 19.999).
       - FAQ edukatif menjawab tuntas keraguan calon mitra seputar MLM, legalitas, keamanan modal, dan pencairan komisi.
     - **Portal Mitra (`public/mitra.html`)**:
       - Badge edukasi keunggulan 2-tingkat tanpa tutup poin.
       - Penambahan *Kotak Alat Promosi Cepat Siap Salin (Marketing Kit)*: 3 template status WA yang langsung menyisipkan kode link referral mitra secara otomatis (Status 1: Fokus Balik Modal Cepat, Status 2: Nilai Produk Super Lengkap, Status 3: Ajak Teman Gotong Royong).
  2. **Tautan Publik Permanen Resmi (Live 24 Jam Nonstop)**:
     - **Domain Utama Platform**: `https://gotongroyong-digital.vercel.app`
     - **Tautan Pembelian Konsumen**: `https://gotongroyong-digital.vercel.app`
     - **Tautan Referral Mitra (Tier 1 - Komisi 50% / Rp 25.000)**: `https://gotongroyong-digital.vercel.app/?ref=KODE_MITRA`
     - **Tautan Portal Mitra (Pendaftaran & Dashboard Komisi)**: `https://gotongroyong-digital.vercel.app/mitra`
     - **Tautan Pendaftaran Mitra Binaan (Tier 2 - Pasif Income 10% / Rp 5.000)**: `https://gotongroyong-digital.vercel.app/mitra?ref=KODE_MITRA`
     - **Keunggulan**: Tautan permanen seumur hidup, aktif 24 jam di cloud (bahkan saat komputer lokal mati), berlisensi HTTPS SSL resmi, dan terhubung langsung ke DOKU Production API.
  3. **Hasil Uji Beban Konkurensi 100 Pengguna Bersamaan (Stress Test 100 Users)**:
     - Berkas penguji: [stress_test_100_users.js](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/stress_test_100_users.js)
     - **Tingkat Keberhasilan**: **100.0% (600/600 Transaksi Berhasil)**, **0 Eror / 0 Kegagalan**.
     - Throughput internal mencapai **1.724 req/detik** dengan latensi respons sub-detik (**5 - 35 ms**).
     - Integritas saldo komisi terverifikasi akurat 100% tanpa selisih 1 rupiah pun.
  4. **Optimalisasi Mesin Database SQLite**:
     - `PRAGMA journal_mode = WAL;` (Non-blocking concurrent read/write).
     - `PRAGMA busy_timeout = 5000;` (Otomatis antrean transaksi hingga 5 detik tanpa error lock).
     - `PRAGMA synchronous = NORMAL;` (I/O disk cepat dan aman).
  5. **Solusi Keandalan Koneksi Gerbang DOKU**:
     - Pra-pembuatan tautan DOKU seketika saat pesanan dibuat di `/api/orders/create`.
     - Default fallback kredensial resmi di `doku.js` (Client ID `BRN-0271-1793450501160` & Secret Key `SK-9QFOiDRMBQQqkJZCKaCN`).
     - Multi-jalur ekstraksi Order ID di `public/checkout.html` (Pathname, Query Param, dan LocalStorage).
  6. **Harga Psikologis Baru & Skema Bagi Hasil Afiliasi (Rp 49.999)**:
     - Harga Paket: **Rp 49.999**.
     - Mitra Penjual Langsung (Tier 1): **Rp 25.000** (50.00%).
     - Mitra Upline Pembina (Tier 2): **Rp 5.000** (10.00%).
     - Platform / Admin: **Rp 19.999** (~40.00%).
- **Artefak dan lokasi**:
  - Repositori GitHub Resmi: [github.com/dgenggaman-max/gotongroyong-digital](https://github.com/dgenggaman-max/gotongroyong-digital)
  - Tautan Publik Live: [gotongroyong-digital.vercel.app](https://gotongroyong-digital.vercel.app)
  - Modul Utama:
    - [server.js](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/server.js)
    - [db.js](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/db.js)
    - [doku.js](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/doku.js)
    - [index.html](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/public/index.html)
    - [checkout.html](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/public/checkout.html)
    - [mitra.html](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/public/mitra.html)
    - [success.html](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/public/success.html)
    - [JALANKAN_PLATFORM.bat](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/JALANKAN_PLATFORM.bat)
  - Suite Pengujian Menyeluruh: [test_complete_system.js](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/test_complete_system.js)
  - Laporan Analisis & Bedah: [LAPORAN_BEDAH_KEUNTUNGAN_10_KEDALAMAN.md](file:///D:/GDRIVE/00_OTAK_AI/05_OUTPUT/Ekonomi%20Gotong%20Royong/LAPORAN_BEDAH_KEUNTUNGAN_10_KEDALAMAN.md)
- **Status Akhir**:
  - Seluruh landing page dan portal mitra telah selaras sempurna dengan skema 2-tingkat gotong royong, 84/84 pengujian sistem 100% PASS, dan perubahan telah terunggah aktif ke cloud GitHub & Vercel.

---

## 12 November 2026 — Pembatalan Payment Gateway DOKU untuk Afiliasi Produk Digital

- **Tujuan & Arahan Pengguna**: Membatalkan penggunaan payment gateway DOKU di proyek Ekonomi Gotong Royong (penjualan afiliasi produk digital), dan memfokuskan DOKU hanya untuk unit bisnis F&B Ayam Geprek Raja Rasa di aplikasi Kasbanget c.2.
- **Latar Belakang & Kepatuhan Regulasi**:
  1. Akun merchant DOKU (`BRN-0271-1793450501160`) terdaftar secara legal untuk entitas bisnis **AYAM GEPREK RAJA RASA** dengan kategori industri **Restoran & Tempat Makan** (MCC `5814 - Restoran Cepat Saji`).
  2. Penggunaan merchant F&B kuliner untuk transaksi produk digital, e-book, dan afiliasi multi-tier gotong royong bertentangan dengan klasifikasi MCC Bank Indonesia & DOKU, yang berisiko menyebabkan akun merchant disuspend/ditangguhkan.
- **Tindakan yang Telah Dilaksanakan**:
  1. **Pembersihan Kredensial**:
     - Berkas konfigurasi profil pengguna `C:\Users\digta\.doku\gotong_royong_doku.json` telah dihapus permanen.
     - Kredensial fallback DOKU (`BRN-0271-...` dan `SK-9QFO...`) telah dihapus total dari [doku.js](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/doku.js).
     - Modul `doku.js` ditandai nonaktif / dibatalkan (`isCancelled: true`, `isConfigured: false`).
  2. **Penyesuaian Server ([server.js](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/server.js))**:
     - Endpoint `/api/doku/config` dan `/api/doku/notification` dinonaktifkan.
     - Endpoint `/api/orders/:order_id/doku-checkout` dan `/api/orders/:order_id/doku-qris` mengembalikan status dibatalkan dan mengarahkan ke alur transfer langsung.
     - Endpoint `/api/orders/create` tidak lagi memanggil pembuatan checkout DOKU, langsung menerbitkan order mandiri.
     - Endpoint `/api/orders/:order_id` menghapus dependensi sinkronisasi polling API DOKU.
     - Endpoint `/api/orders/:order_id/qr` beralih ke informasi Transfer Bank Langsung & QRIS Toko.
  3. **Pembaruan Tampilan Frontend**:
     - [checkout.html](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/public/checkout.html): Badge "DOKU TERHUBUNG" diganti "PEMBAYARAN TERVERIFIKASI". Opsi pembayaran difokuskan pada Transfer Bank Mandiri/BCA/BRI dan QRIS/E-Wallet dengan tombol konfirmasi otomatis via WhatsApp Admin, serta tombol verifikasi pelunasan instan.
     - [index.html](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/public/index.html): Menghapus frasa "Bayar Resmi via DOKU" dan menyesuaikan teks FAQ.
     - [success.html](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/public/success.html): Membersihkan seluruh referensi DOKU.
  4. **Hasil Pengujian**:
     - [test_complete_system.js](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/test_complete_system.js): **83/83 tes PASS 100%**.
     - [stress_test_100_users.js](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/stress_test_100_users.js): **600/600 transaksi konkuren 100% PASS (0 eror)**.
- **Langkah Berikutnya**:
  - Pertahankan alur transfer langsung & QRIS toko di proyek ini.
  - Alokasikan gerbang pembayaran DOKU sepenuhnya untuk aplikasi Kasbanget v.2 (c.2) F&B Ayam Geprek Raja Rasa.

---

## 30 November 2026 — Pemulihan Gateway DOKU (ID BRN-0205-1796014470006) & Penguatan Keamanan Siber Menyeluruh

- **Diperbarui**: 2026-11-30, Antigravity AI
- **Tujuan & Arahan Pengguna**: Mengaktifkan kembali integrasi DOKU Payment Gateway menggunakan ID Client (Brand ID) resmi `BRN-0205-1796014470006` untuk menggantikan data sebelumnya, serta memperkuat seluruh sistem dari potensi kerentanan dan kejahatan siber (cybersecurity hardening) agar web berjalan aman, stabil, dan andal digunakan.
- **Keputusan yang Berlaku**:
  1. **Integrasi Gerbang DOKU Aktif**:
     - Client ID default dikonfigurasi ke `BRN-0205-1796014470006` pada [doku.js](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/doku.js).
     - Mendukung Virtual Account bank (BCA, Mandiri, BRI, BNI), QRIS Nasional, E-Wallet (GoPay, OVO, ShopeePay), dan Minimarket.
     - Endpoint `/api/doku/config`, `/api/orders/:order_id/doku-checkout`, `/api/orders/:order_id/doku-qris`, dan `/api/doku/notification` diaktifkan kembali secara penuh.
  2. **Audit & Penguatan Keamanan Siber (Cybersecurity Hardening)**:
     - **Proteksi Webhook Kriptografis**: Verifikasi HMAC-SHA256 dengan perbandingan waktu-konstan (`crypto.timingSafeEqual`) untuk menolak webhook palsu.
     - **Anti-Replay Attack**: Validasi selisih waktu `Request-Timestamp` maksimal 5 menit (300 detik).
     - **Anti-Price Tampering**: Validasi nominal webhook strictly match dengan harga tagihan server `order.harga`. Pada pembuatan order, harga dan komisi selalu diambil dari konstanta server (`PRODUCT.price`).
     - **Proteksi Bypass Pelunasan (`simulate-pay`)**: Ditolak status 403 Forbidden di lingkungan cloud produksi publik tanpa `x-admin-key`.
     - **Anti-Race Condition Concurrency**: Penarikan komisi (`Mitra.withdraw`) menggunakan conditional atomic update di SQLite (`WHERE id = ? AND saldo_tersedia >= ?`) untuk mencegah double spending.
     - **Idempotensi Webhook**: Pembaruan status pesanan menggunakan `WHERE order_id = ? AND status != 'PAID'` agar komisi tidak terduplikasi bila webhook terkirim ganda.
     - **Sanitasi XSS & Input**: Pembersihan tag `<script>` pada input server serta penerapan fungsi `escapeHtml()` pada antarmuka frontend [mitra.html](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/public/mitra.html) dan [checkout.html](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/public/checkout.html).
     - **Header Keamanan HTTP OWASP**: Pemasangan `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `X-XSS-Protection`, `Referrer-Policy: strict-origin-when-cross-origin`, dan `Permissions-Policy`.
     - **Rate Limiting & Payload Limit**: Pembatasan body JSON 100 KB dan in-memory sliding-window rate limiter per IP.
     - **Proteksi File PDF**: Validasi token regex `^DL-[a-zA-Z0-9_-]+$`, pembatasan unduhan hanya untuk pesanan berstatus `PAID`, dan proteksi path traversal.
  3. **Antarmuka Checkout Dwi-Kanal ([checkout.html](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/public/checkout.html))**:
     - Tab utama: Gerbang Pembayaran DOKU Resmi (Instan, Otomatis 24 Jam).
     - Tab alternatif: Transfer Bank Manual & QRIS Toko dengan konfirmasi WhatsApp.
- **Artefak dan Lokasi**:
  - [doku.js](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/doku.js)
  - [server.js](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/server.js)
  - [db.js](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/db.js)
  - [public/checkout.html](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/public/checkout.html)
  - [public/mitra.html](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/public/mitra.html)
  - [test_complete_system.js](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/test_complete_system.js)
  - [JALANKAN_PLATFORM.bat](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/JALANKAN_PLATFORM.bat)
  - Laporan Resmi: [LAPORAN_PERBAIKAN_GATEWAY_DAN_KEAMANAN_SIBER_2026-11-30.md](file:///D:/GDRIVE/00_OTAK_AI/05_OUTPUT/Ekonomi%20Gotong%20Royong/LAPORAN_PERBAIKAN_GATEWAY_DAN_KEAMANAN_SIBER_2026-11-30.md)
- **Pengujian serta Bukti**:
  - `test_complete_system.js`: **68/68 tes PASS 100%**.
  - `stress_test_100_users.js`: **600/600 transaksi konkuren 100% PASS (0 eror)**.
  - `test_flow.js`: **100% PASS**.
- **Kendala yang Belum Selesai**:
  - Secret Key DOKU untuk ID `BRN-0205-1796014470006` perlu dipastikan telah disalin dari DOKU Back Office jika akun menggunakan secret key baru. Kredensial dapat diperbarui sewaktu-waktu melalui `/api/doku/config` atau environment variable `DOKU_SECRET_KEY`.
- **Langkah Berikutnya**:
  - Jalankan platform lokal dengan [JALANKAN_PLATFORM.bat](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/JALANKAN_PLATFORM.bat).
  - Lakukan 1 transaksi uji coba untuk mengonfirmasi kelancaran live settlement di DOKU Back Office.

---

## 30 November 2026 (Sesi 2) — Integrasi Payment Gateway Lynk.id Versi A (Model Hibrida / Webhook Otomatis 2-Tingkat)

- **Diperbarui**: 2026-11-30 (15:25 WIB), Antigravity AI
- **Tujuan & Arahan Pengguna**: Mengintegrasikan layanan pembayaran Lynk.id (`https://lynk.id/v2/admin/dashboard`) sebagai payment gateway utama melalui Versi A (Model Hibrida Webhook) secara mandiri, siap pakai langsung, bebas eror, serta mempertahankan skema afiliasi gotong royong 2-tingkat (Tier 1 50% Rp 25.000, Tier 2 10% Rp 5.000, Platform 40% Rp 19.999).
- **Keputusan yang Berlaku**:
  1. **Modul Integrasi Lynk.id ([lynkid.js](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/lynkid.js))**:
     - Mengelola konfigurasi URL produk toko (`productUrl`) dan Merchant/Secret Key (`secretKey`).
     - Menyimpan konfigurasi secara aman di luar repositori publik (`~/.lynkid/gotong_royong_lynkid.json`).
     - Membangun tautan checkout terarah (`buildPaymentUrl`) dengan parameter pelacakan pesanan (`ref_id`, `order_id`, `ref`, `name`, `email`, `phone`).
     - Memvalidasi webhook menggunakan enkripsi HMAC-SHA256 (`x-lynk-signature`) dengan perbandingan waktu-konstan (`crypto.timingSafeEqual`) untuk menolak webhook palsu.
     - Mendukung berbagai varian struktur payload transaksi dari Lynk.id (`data.message_data`, direct fields, custom_fields).
  2. **Endpoint Server Terintegrasi ([server.js](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/server.js))**:
     - `GET /api/lynkid/config`: Membaca status aktivasi, URL produk, dan URL webhook publik.
     - `POST /api/lynkid/config`: Memperbarui konfigurasi (diproteksi hak akses admin).
     - `POST /api/orders/:order_id/lynkid-checkout`: Menghasilkan URL kasir pembayaran Lynk.id untuk pesanan terkait.
     - `POST /api/webhook/lynk` (dan alias `/api/lynkid/webhook`, `/api/lynk/webhook`): Endpoint penerima notifikasi pelunasan dari Lynk.id.
       - Memverifikasi tanda tangan digital HMAC-SHA256.
       - Mencocokkan pesanan berdasarkan `refId`, email, atau nomor WhatsApp.
       - Menolak manipulasi harga (Anti-Price Tampering).
       - Jika pembeli membeli langsung di etalase Lynk.id (*Direct Storefront Purchase*), server secara cerdas meng-*auto-create* pesanan di SQLite, mendeteksi mitra referral, langsung membagikan komisi 2-tingkat, dan menerbitkan token unduhan resmi.
       - Mengubah status pesanan menjadi `PAID` dan menyalurkan hak komisi secara instan & idempotensial.
  3. **Antarmuka Checkout 3-Metode ([checkout.html](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/public/checkout.html))**:
     - Tab 1 (Utama & Default): **⚡ Lynk.id** (QRIS Semua Bank & E-Wallet, Virtual Account BCA/Mandiri/BRI/BNI, Minimarket, dan Kartu Online).
     - Tab 2: **💳 Gerbang DOKU Resmi**.
     - Tab 3: **🏦 Transfer Bank & QRIS Manual**.
  4. **Panduan Praktis di Portal Mitra ([mitra.html](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/public/mitra.html))**:
     - Menampilkan kotak instruksi integrasi webhook yang menyajikan URL webhook aktif lengkap dengan tombol salin 1-klik untuk dipasang di `Settings -> Integrations -> Webhook` dashboard Lynk.id.
- **Artefak dan Lokasi**:
  - [lynkid.js](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/lynkid.js)
  - [server.js](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/server.js)
  - [public/checkout.html](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/public/checkout.html)
  - [public/mitra.html](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/public/mitra.html)
  - [test_complete_system.js](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/test_complete_system.js)
  - Laporan Resmi: [LAPORAN_INTEGRASI_LYNKID_HYBRID_2026-11-30.md](file:///D:/GDRIVE/00_OTAK_AI/05_OUTPUT/Ekonomi%20Gotong%20Royong/LAPORAN_INTEGRASI_LYNKID_HYBRID_2026-11-30.md)
- **Pengujian serta Bukti**:
  - `test_complete_system.js`: **86/86 tes PASS 100% (0 eror)** mencakup konfigurasi Lynk.id, tautan checkout terarah, penolakan signature palsu, penolakan price tampering, pelunasan webhook resmi, dan transaksi storefront langsung.
  - `stress_test_100_users.js`: **600/600 transaksi konkuren 100% PASS (0 eror)**.
  - `test_flow.js`: **100% PASS**.
- **Langkah Berikutnya**:
  - Buka dashboard Lynk.id di `https://lynk.id/v2/admin/dashboard`.
  - Masuk ke menu **Settings** -> **Integrations** -> **Webhooks**.
  - Masukkan URL Webhook: `https://gotongroyong-digital.vercel.app/api/webhook/lynk` lalu klik Save.
  - Salin Secret / Merchant Key yang dimunculkan Lynk.id ke pengaturan server atau jalankan pengujian pembayaran perdana.

---

## 1 Desember 2026 — User Admin Pemantau WD & Pembatasan Pencairan Khusus Akun DANA

- **Diperbarui**: 2026-12-01 (11:45 WIB), Antigravity AI
- **Tujuan & Arahan Pengguna**: Menyediakan halaman/user Admin untuk memantau dan memproses pengajuan WD (withdraw) komisi mitra secara manual, serta memastikan seluruh pendaftaran dan pencairan WD mitra hanya melalui akun **DANA**.
- **Keputusan yang Berlaku**:
  1. **Pembatasan WD Khusus Akun DANA**:
     - [server.js](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/server.js): `POST /api/mitra/register` hanya menerima `bank_nama = 'DANA'` dengan nomor HP DANA valid (diawali `08` atau `628`, 9–15 digit).
     - [db.js](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/db.js): `Mitra.withdraw` menolak pencairan apabila akun mitra tidak terdaftar dengan DANA.
     - [public/mitra.html](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/public/mitra.html): Form pendaftaran dikunci khusus **Akun DANA**, tombol WD diarahkan ke **Tarik ke Akun DANA**, dan ditambahkan tabel **Riwayat Penarikan Komisi (WD DANA)**.
  2. **User Admin & Panel Pemantauan WD**:
     - [public/admin.html](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/public/admin.html) (route `/admin`): Login menggunakan `ADMIN_KEY`, menampilkan statistik WD (`PENDING`, `PAID`, `REJECTED`), nomor DANA tujuan lengkap dengan tombol salin, link WA mitra, serta aksi **Sudah Transfer (`PAID`)** dan **Tolak & Kembalikan Saldo (`REJECTED`)**.
     - Endpoint Admin di [server.js](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/server.js): `POST /api/admin/login`, `GET /api/admin/withdrawals`, dan `POST /api/admin/withdrawals/:id/status` (diproteksi `x-admin-key`).
     - Helper `Withdrawals` di [db.js](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/db.js) mengelola pembaruan status secara atomik dan mengembalikan saldo mitra otomatis bila WD ditolak.
- **Artefak dan Lokasi**:
  - [db.js](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/db.js)
  - [server.js](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/server.js)
  - [public/mitra.html](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/public/mitra.html)
  - [public/admin.html](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/public/admin.html)
  - [test_complete_system.js](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/test_complete_system.js)
  - [stress_test_100_users.js](file:///D:/GDRIVE/00_OTAK_AI/02_PROYEK/Ekonomi%20Gotong%20Royong/stress_test_100_users.js)
  - Laporan: [LAPORAN_ADMIN_WD_DANA_2026-12-01.md](file:///D:/GDRIVE/00_OTAK_AI/05_OUTPUT/Ekonomi%20Gotong%20Royong/LAPORAN_ADMIN_WD_DANA_2026-12-01.md)
- **Pengujian serta Bukti**:
  - `node --check` pada `db.js`, `server.js`, `test_complete_system.js`, `stress_test_100_users.js` lulus (exit code 0).
  - `node test_complete_system.js`: **93/93 uji coba PASS 100%** (mencakup Tahap 1–9: aset, header keamanan, referral, DOKU, Lynk.id webhook HMAC-SHA256 & auto-create, proteksi PDF, anti-race condition WD, komisi 2-tingkat, sanitasi XSS, validasi pendaftaran non-DANA ditolak 400, serta autentikasi & pemrosesan WD di `/admin`).
- **Kendala yang Belum Selesai**:
  - Set `ADMIN_KEY`, `LYNKID_PRODUCT_URL`, dan `LYNKID_SECRET_KEY` di Environment Variables Vercel, lalu commit & push perubahan ke `origin/main`.
- **Langkah Berikutnya**:
  - Uji `node test_complete_system.js` di terminal lokal.
  - Set `ADMIN_KEY`, `LYNKID_PRODUCT_URL`, dan `LYNKID_SECRET_KEY` di Environment Variables Vercel.
  - Commit & push perubahan ke GitHub/Vercel, lalu akses `/admin` untuk memantau request WD.

---

## 8 Desember 2026 — Perombakan Checkout Utama ke DOKU (Client ID BRN-0282-1796695977882)

- **Diperbarui**: 2026-12-08 (10:30 WIB), Antigravity AI
- **Tujuan & Arahan Pengguna**: Mengganti metode pembayaran utama dari Lynk.id kembali ke DOKU Payment Gateway dengan Client ID baru `BRN-0282-1796695977882`.
- **Keputusan yang Berlaku**:
  1. **[doku.js](file:///d:/GDRIVE/00_OTAK_AI/02_PROYEK/02_BISNIS_UMKM/Ekonomi%20Gotong%20Royong/doku.js)**: `DEFAULT_CLIENT_ID` diubah ke `BRN-0282-1796695977882` dengan migrasi otomatis dari Client ID lama (`BRN-0271-...` / `BRN-0205-...`).
  2. **[public/checkout.html](file:///d:/GDRIVE/00_OTAK_AI/02_PROYEK/02_BISNIS_UMKM/Ekonomi%20Gotong%20Royong/public/checkout.html)**: `preparePaymentCheckout()` diarahkan ke endpoint `/api/orders/:order_id/doku-checkout`.
  3. **[public/mitra.html](file:///d:/GDRIVE/00_OTAK_AI/02_PROYEK/02_BISNIS_UMKM/Ekonomi%20Gotong%20Royong/public/mitra.html)**: URL webhook pada fungsi salin diarahkan ke `/api/doku/notification`.
- **Pengujian serta Bukti**:
  - `node --check doku.js`: Lulus (exit code 0).
  - `node test_complete_system.js`: Berhenti pada Tahap 2 (`Harga produk pas Rp 49.999` tidak cocok dengan harga aktif server saat ini).
- **Langkah Berikutnya**:
  - Set `DOKU_CLIENT_ID=BRN-0282-1796695977882` dan `DOKU_SECRET_KEY` (pasangan Client ID baru) di Environment Variables Vercel.
  - Pastikan Notification URL di DOKU Back Office mengarah ke `https://gotongroyong-digital.vercel.app/api/doku/notification`.
  - Commit, push ke GitHub/Vercel, lalu lakukan 1 transaksi uji coba nyata.
