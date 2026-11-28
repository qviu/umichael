# Michael.asia

Situs statis info & review produk (kartu kredit, reksa dana, ponsel, router, laptop, audio). Tanpa dependensi — cukup Node.js 20+.

## Menjalankan

```bash
npm run dev        # build + preview di http://localhost:8080
npm run build      # hasil di folder dist/
```

## Menambah konten

Semua konten ada di `content/data.mjs`:

- `categories` — daftar kategori (tambah kategori baru cukup dengan menambah satu objek).
- `reviews` — review produk: rating, harga, kelebihan/kekurangan, spesifikasi, isi, kesimpulan.
  Kunci `specs` dipakai untuk **tabel perbandingan** otomatis di halaman kategori, jadi gunakan nama kunci yang sama untuk produk sekategori.
- `guides` — artikel panduan tanpa rating.

Di isi artikel (`body`), baris yang diawali `## ` menjadi subjudul, dan `**teks**` menjadi tebal.

> ⚠️ Review bawaan adalah **konten contoh dengan produk fiktif** (`sample: true`, tampil dengan label "Contoh").
> Ganti dengan review asli sebelum online. Data terstruktur (schema.org Review) hanya dikeluarkan untuk review dengan `sample` bukan `true`.

## Halaman yang dihasilkan

Beranda, halaman per kategori (dengan tabel perbandingan), halaman review, panduan, pencarian, Tentang, Disclaimer, 404, `sitemap.xml`, dan `robots.txt`.

## Deploy

Upload isi folder `dist/` ke hosting statis apa pun (Netlify, Vercel, Cloudflare Pages, GitHub Pages, atau cPanel).
Build command: `npm run build`, output directory: `dist`. Arahkan domain `michael.asia` ke hosting tersebut.

## Pemendek link (michaelasia.com)

Tulis link di `content/links.mjs`, contoh `"bca-jcb": "/review/kartu-kredit-bca-jcb-black/"`
→ `michaelasia.com/bca-jcb` mengarah ke halaman review itu. `npm run build` juga membangun `dist-short/`,
dan memberi peringatan bila halaman tujuan belum ada. Huruf besar/kecil dan `_` diabaikan (`/BCA_JCB` tetap jalan).

Preview: `npm run serve:short` → http://localhost:8081/bca-jcb

Deploy (satu kali setup):
1. Buat repo kedua, misalnya `michaelasia-short` (boleh kosong).
2. Buat *fine-grained personal access token* dengan akses **Contents: Read and write** ke repo kedua itu saja.
3. Di repo utama → Settings → Secrets and variables → Actions:
   - Secret `SHORT_DEPLOY_TOKEN` = token tadi
   - Variable `SHORT_REPO` = `USERNAME/michaelasia-short`
4. Di repo kedua → Settings → Pages → Source: *Deploy from a branch* → `gh-pages`. Custom domain: `michaelasia.com`.
5. DNS michaelasia.com: 4 record A ke 185.199.108.153 / .109.153 / .110.153 / .111.153.

## Gambar

1. Taruh file di `content/images/` (JPG, PNG, WebP, AVIF, GIF, atau SVG). Nama file sebaiknya huruf kecil tanpa spasi, mis. `bca-jcb-black.jpg`.
2. Di review (`content/data.mjs`):
   ```js
   image: "bca-jcb-black.jpg",                 // gambar utama: kartu, header review, perbandingan, preview WhatsApp/Facebook
   imageCaption: "Kartu BCA JCB Black",         // opsional
   gallery: [["lounge.jpg", "JCB Lounge di Narita"], ["kartu-belakang.jpg", "Bagian belakang"]], // opsional
   ```
3. Gambar di tengah artikel: tambahkan baris `"![Keterangan gambar](nama-file.jpg)"` di `body`.

Build memberi peringatan bila file tidak ditemukan atau lebih dari 600 KB. Ukuran ideal: lebar 1200–1600 px, < 300 KB.
Untuk preview link di WhatsApp/Facebook, gunakan JPG/PNG (SVG tidak didukung di sana).
Upload dari HP: buka repo di github.com → folder `content/images` → **Add file → Upload files**.

## Carousel Instagram

```bash
node instagram.mjs kartu-kredit-bca-jcb-black
```
Membuat 5 slide 1080×1350 (sampul, fakta utama, kelebihan, kekurangan, kesimpulan + link pendek) dan `caption.txt`
di `instagram/<slug>/`. Sumbernya data review yang sama, jadi cukup perbarui `content/data.mjs`.
