# Panduan Pengelolaan Proyek Hibrida "Arsip Ngaji Gus Baha"

Selamat datang di panduan operasional **Arsip Ngaji Gus Baha** — proyek blog hibrida **Blogger + GitHub Pages** untuk menyajikan pustaka ceramah utuh, transkrip berkonteks, dan anekdot KH. Bahauddin Nursalim dengan tampilan tenang serta pengaman anti-multi-tafsir.

Dengan arsitektur hibrida ini:
- **Template kerangka XML** (`dist/theme.xml`) hanya perlu diunggah ke Blogger saat pengaturan awal atau ketika ada perubahan struktur XML / versi aset.
- **Tampilan (CSS) dan fitur interaktif (JS)** disajikan langsung dari folder `docs/` melalui **GitHub Pages**, sehingga perbaikan desain atau fitur cukup dilakukan lewat `npm run build` lalu `git push`.

---

## Prasyarat Singkat

1. **Node.js** (minimal versi 18; tidak perlu memasang paket `npm install` tambahan karena skrip build memakai modul bawaan Node.js).
2. Akun **GitHub** (untuk menyimpan repositori dan menyajikan folder `/docs` lewat GitHub Pages).
3. Akun **Blogger** (disarankan menyiapkan 1 **blog cadangan/uji coba** terlebih dahulu sebelum menerapkan ke blog utama).

---

## 1. Mengatur `config.json` dan Menjalankan Build

Buka berkas `config.json` di folder utama proyek dan sesuaikan nilainya dengan data milik Anda:

```json
{
  "siteName": "Arsip Ngaji Gus Baha",
  "tagline": "Pustaka Ceramah Utuh, Transkrip Berkonteks, dan Anekdot KH. Bahauddin Nursalim",
  "githubPagesBaseUrl": "https://USERNAME-GITHUB.github.io/NAMA-REPO",
  "assetVersion": "1.0.0",
  "contactEmail": "email-redaksi-anda@gmail.com",
  "reportFormUrl": "",
  "labels": [
    "Ceramah Utuh",
    "Anekdot Utuh",
    "Intisari Ngaji",
    "Tafsir & Kitab",
    "Fiqih Keseharian",
    "Keluarga & Hati"
  ],
  "pages": {
    "about": "/p/tentang-kami.html",
    "contact": "/p/kontak.html",
    "privacy": "/p/kebijakan-privasi.html",
    "disclaimer": "/p/disclaimer.html"
  }
}
```

### Penjelasan Field Penting:
- **`githubPagesBaseUrl`**: Isi dengan alamat publik GitHub Pages Anda, misalnya `https://wafadigitrade-sudo.github.io/arsip-ngaji-gusbaha` (tanpa garis miring `/` di akhir). *Catatan: jika masih berisi URL repositori `.git`, skrip `scripts/build.js` akan otomatis mengonversinya menjadi format `https://<user>.github.io/<repo>` saat build.*
- **`contactEmail`**: Alamat email resmi pengelola untuk menerima koreksi transkrip, masukan, dan permintaan *take-down*. Jangan lupa mengganti alamat email yang sama di dalam draf `pages/kontak.html` dan `pages/kebijakan-privasi.html` sebelum diterbitkan di Blogger.
- **`reportFormUrl`**: Opsional. Jika Anda punya Google Form khusus laporan koreksi, tempel URL-nya di sini. Jika dikosongkan (`""`), tombol **Lapor Kekeliruan / Salah Konteks** otomatis menggunakan `mailto:` menuju `contactEmail` dengan subjek dan isi yang sudah terisi judul serta URL artikel.
- **`assetVersion`**: Nomor versi aset CSS/JS (`?v=1.0.0`) untuk pengaturan cache browser.
- **`pages`**: Pastikan slug URL cocok dengan URL halaman statis yang dibuat di Blogger (misalnya jika Blogger membuat `/p/tentang.html`, ubah nilai `"about"` menjadi `"/p/tentang.html"`).

### Menjalankan Build:
Buka terminal (PowerShell / Command Prompt) di folder proyek, lalu jalankan:

```bash
npm run build
```

(Atau langsung `node scripts/build.js`.)

Skrip ini akan otomatis:
1. Menyalin `src/css/*` ke `docs/css/` dan `src/js/*` ke `docs/js/`.
2. Menggabungkan seluruh modul `src/xml/*` menjadi satu berkas `dist/theme.xml`.
3. Memvalidasi *well-formedness* XML Blogger v3 (memastikan tidak ada tag tak tertutup, tidak ada karakter `&` liar, dan seluruh blok CDATA valid).

---

## 2. Mengaktifkan GitHub Pages pada Folder `/docs`

Agar Blogger dapat memuat CSS dan JavaScript dari repositori GitHub Anda:

1. Unggah (*push*) seluruh proyek ini ke repositori GitHub Anda (pastikan folder `docs/` ikut ter-commit dan ter-push).
2. Buka halaman repositori di GitHub → klik tab **Settings** (Pengaturan).
3. Di menu sebelah kiri, pilih **Pages**.
4. Pada bagian **Build and deployment**:
   - **Source**: pilih **Deploy from a branch**.
   - **Branch**: pilih **`main`** (atau branch utama Anda), lalu pada pilihan folder pilih **`/docs`**.
   - Klik **Save**.
5. Tunggu 1–3 menit sampai GitHub menampilkan tautan situs GitHub Pages Anda (misalnya `https://wafadigitrade-sudo.github.io/arsip-ngaji-gusbaha/`).
6. Uji di browser dengan membuka langsung:
   - `https://<username>.github.io/<nama-repo>/css/style.css`
   - `https://<username>.github.io/<nama-repo>/js/app.js`
   - `https://<username>.github.io/<nama-repo>/js/monetization.js`

   Jika ketiganya menampilkan isi kode CSS/JS (bukan halaman 404), berarti GitHub Pages sudah aktif dan siap digunakan oleh Blogger.

---

## 3. Mengunggah `dist/theme.xml` ke Blogger & Membuat 4 Halaman Wajib

> **Sangat Disarankan:** Uji dulu seluruh proses di bawah ini pada **1 blog cadangan/uji coba** di Blogger agar Anda dapat mengecek tampilan desktop & HP sebelum memasangnya di blog utama.

### A. Mengunggah Tema ke Blogger
1. Masuk ke dashboard **Blogger** → pilih blog tujuan.
2. Buka menu **Tema** (*Theme*).
3. Klik ikon panah kecil di sebelah tombol **Sesuaikan** → pilih **Cadangkan** (*Backup*) dulu bila sudah ada tema lama.
4. Klik lagi ikon panah kecil tersebut → pilih **Pulihkan** (*Restore*) → klik **Upload**.
5. Pilih berkas `dist/theme.xml` dari komputer Anda.
6. Tunggu notifikasi *"Tema dipulihkan"*.
7. Buka menu **Tema** → panah kecil → **Setelan Seluler** (*Mobile Settings*) → pastikan memilih **Desktop** (karena tema kita sudah *responsive mobile-first*, sehingga versi seluler bawaan Blogger tidak boleh menimpa desain kita).

### B. Membuat 4 Halaman Statis Wajib
Masuk ke menu **Halaman** (*Pages*) → **Halaman Baru** → ubah mode editor di pojok kiri atas ke **Tampilan HTML** (*HTML view*), lalu buat 4 halaman berikut:

1. **Tentang Kami** — salin isi dari `pages/tentang.html`
2. **Kontak** — salin isi dari `pages/kontak.html`
3. **Kebijakan Privasi** — salin isi dari `pages/kebijakan-privasi.html`
4. **Disclaimer** — salin isi dari `pages/disclaimer.html`

> **Tips URL:** Setelah keempat halaman diterbitkan, cek URL masing-masing halaman di Blogger (contoh: `/p/tentang-kami.html` atau `/p/tentang.html`). Pastikan nilai `pages` di `config.json` cocok dengan URL tersebut; jika berbeda, perbarui `config.json`, jalankan `npm run build`, lalu unggah ulang `dist/theme.xml`.

---

## 4. Membuat Artikel Baru Menggunakan `tools/generator/index.html`

Agar setiap postingan mematuhi prinsip **ceramah utuh** dan **pengaman anti-multi-tafsir**, selalu susun artikel melalui alat lokal yang telah disediakan:

1. Buka folder `tools/generator/` di komputer Anda, lalu **klik dua kali** (*double-click*) berkas `index.html` untuk membukanya langsung di browser (tidak perlu server maupun koneksi internet).
2. Isi seluruh kolom wajib:
   - **Judul Artikel** (gunakan judul netral & deskriptif, tanpa *clickbait*).
   - **Jenis Bahasan** (*Ceramah Utuh*, *Penjelasan Tematik*, *Analogi / Perumpamaan*, *Anekdot Utuh*, atau *Nukilan Kitab*).
   - **Tautan Video YouTube Ceramah Utuh** (otomatis mengekstrak ID video dan menolak tautan Shorts/tidak valid).
   - **Nama Kanal Sumber Resmi** dan **Durasi Ceramah Utuh** (contoh: `01:12:45`).
   - **Konteks Pengantar Wajib** (minimal 60 karakter — penghitung karakter otomatis membantu Anda).
   - **Intisari Utama** (3–5 poin ringkas, satu poin per baris).
   - **Daftar Bab & Rentang Argumen Utuh** (klik **+ Tambah Bab**, masukkan menit mulai–selesai format `MM:SS` atau `HH:MM:SS`; detik `data-start` dihitung otomatis).
   - **Transkrip / Uraian Terstruktur** (awali subjudul dengan `## `, sub-subjudul dengan `### `, kutipan berkonteks dengan `> `, dan pisahkan paragraf dengan baris kosong).
   - Opsional: **Glosarium Istilah** dan **Kartu Rekomendasi Afiliasi Buku/Kitab**.
3. Gunakan tombol **Simpan Draf di Browser** secara berkala agar ketikan transkrip panjang tidak hilang bila browser tertutup.
4. Periksa dan centang **semua 3 kotak Checklist Verifikasi Wajib**.
5. Klik **Buat Kode HTML untuk Blogger**.
   - Jika ada kolom wajib yang terlewat, alat akan menampilkan daftar kekurangannya secara jelas dan tidak membuat HTML sebelum semuanya lengkap.
   - Jika lolos, pratinjau singkat dan kode HTML bersih akan tampil di sisi kanan.
6. Klik **Salin Kode HTML**.
7. Di dashboard **Blogger** → **Postingan Baru**:
   - Masukkan **Judul** artikel.
   - Ubah mode editor (pojok kiri atas) ke **Tampilan HTML**.
   - Tempel (*paste*) kode HTML yang tadi disalin.
   - Di panel sebelah kanan, isi **Label** dengan salah satu dari 6 label utama (`Ceramah Utuh`, `Anekdot Utuh`, `Intisari Ngaji`, `Tafsir & Kitab`, `Fiqih Keseharian`, `Keluarga & Hati`) dan isi **Deskripsi Penelusuran** (*Search Description*) singkat untuk SEO.
   - Klik **Pratinjau** untuk memastikan tampilannya rapi, lalu **Publikasikan**.

Anda juga dapat melihat referensi struktur kosong yang jujur pada berkas `pages/contoh-struktur-ceramah.html`.

---

## 5. Mengedit CSS & JavaScript Secara Cepat Lewat GitHub

Keunggulan utama arsitektur hibrida ini adalah kemudahan pembaruan desain dan fitur:

1. Edit berkas sumber di `src/css/style.css`, `src/js/app.js`, atau `src/js/monetization.js`.
2. Jalankan `npm run build` agar perubahan tersalin otomatis ke `docs/css/` dan `docs/js/`.
3. Uji cepat secara lokal dengan membuka `preview/index.html` dan `preview/post.html` di browser Anda (cek juga tampilan HP memakai DevTools ukuran `360px`–`414px`).
4. Commit dan push ke GitHub:
   ```bash
   git add .
   git commit -m "Perbaikan tampilan atau fitur"
   git push
   ```
5. Dalam 1–2 menit, GitHub Pages memperbarui aset dan blog Blogger Anda langsung memakai CSS/JS terbaru **tanpa perlu mengunggah ulang `dist/theme.xml`**.

### Kapan Harus Menaikkan `assetVersion`?
Browser pengunjung kadang menyimpan versi lama CSS/JS (*cache*). Jika Anda melakukan perubahan besar dan ingin memaksa browser seluruh pengunjung langsung mengambil file terbaru:
1. Ubah `"assetVersion"` di `config.json` (misalnya dari `"1.0.0"` menjadi `"1.0.1"`).
2. Jalankan `npm run build` dan `git push`.
3. Unggah ulang `dist/theme.xml` ke Blogger (**Tema → Pulihkan**) agar parameter `?v=1.0.1` pada tag `<link>` dan `<script>` ikut terbarui.

---

## 6. Mengaktifkan Google AdSense & Tautan Afiliasi Buku

### A. Mengaktifkan Iklan Google AdSense (Setelah Disetujui)
Saat baru diluncurkan dan selama proses pendaftaran AdSense, biarkan seluruh slot iklan dalam kondisi default (`enabled: false`, `htmlCode: ""`) agar situs 100% bersih.

Setelah akun Google AdSense Anda **disetujui**:
1. Buka berkas `src/js/monetization.js`.
2. Cari objek `DEFAULT_MONETIZATION_CONFIG.slots`. Terdapat 4 slot yang sudah disiapkan dengan `minHeight` ramah Core Web Vitals dan label halus **"Iklan"**:
   - `below_header` (di bawah header)
   - `mid_article` (otomatis disisipkan di tengah artikel panjang minimal 6 paragraf, tidak akan memotong blok video, kotak konteks, bab, intisari, maupun glosarium)
   - `after_article` (setelah transkrip, sebelum tombol bagikan & lapor koreksi)
   - `sidebar_desktop` (khusus tampilan desktop `>= 1024px`, otomatis tersembunyi di HP)
3. Pada slot yang ingin diaktifkan, ubah `enabled: false` menjadi `enabled: true` dan masukkan kode unit iklan AdSense Anda ke `htmlCode` (gunakan tanda kutip tunggal atau *escape* kutip ganda dengan rapi). Contoh:
   ```js
   after_article: {
     enabled: true,
     htmlCode: '<ins class="adsbygoogle" style="display:block" data-ad-client="ca-pub-XXXXXXXXXXXX" data-ad-slot="1234567890" data-ad-format="auto" data-full-width-responsive="true"></ins><script>(adsbygoogle = window.adsbygoogle || []).push({});</script>',
     minHeight: 250,
     label: "Iklan"
   }
   ```
4. Pastikan skrip utama `adsbygoogle.js` dari AdSense ditambahkan sekali pada `src/xml/head.xml` (di dalam `<head>`), atau disertakan di `htmlCode` sesuai petunjuk resmi AdSense.
5. Jalankan `npm run build`, uji di `preview/post.html`, lalu `git push` (dan unggah ulang `dist/theme.xml` jika mengubah `src/xml/head.xml`).
6. Halaman statis wajib (`/p/tentang.html`, `/p/tentang-kami.html`, `/p/kontak.html`, `/p/kebijakan-privasi.html`, `/p/disclaimer.html`) sudah masuk dalam `excludedPaths` sehingga tetap bebas iklan secara otomatis.

### B. Memasukkan Tautan Afiliasi Buku / Kitab Rujukan
1. Buka `tools/generator/index.html` saat menyusun artikel.
2. Pada **Bagian 6: Kartu Rekomendasi Afiliasi Buku / Kitab Rujukan**, isi:
   - **Nama Buku / Kitab Rujukan** (misalnya *Terjemah Tafsir Al-Jalalain*).
   - **Deskripsi Relevansi dengan Ceramah** (jelaskan secara jujur kaitannya dengan kajian).
   - **Estimasi Kisaran Harga / Teks Tombol** (misalnya `Cek Kitab Rujukan (~Rp145.000)`).
   - **URL Tautan Afiliasi** (tautan resmi program afiliasi toko buku/marketplace Anda).
3. Generator otomatis membungkusnya dengan kelas `.angb-affiliate-card`, lencana **"Tautan Afiliasi"**, catatan transparansi, serta atribut wajib `rel="nofollow sponsored noopener" target="_blank"`.
