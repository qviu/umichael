# Michael.asia

Situs statis info & review produk (kartu kredit, reksa dana, ponsel, router, laptop, audio). Tanpa dependensi — cukup Node.js 20+.

## Menjalankan

```bash
npm run dev        # build + preview di http://localhost:8080
npm run build      # hasil di folder dist/
```

## Menambah & mengedit konten

**Cara termudah: halaman admin di https://michael.asia/admin/** (lihat bagian *Halaman admin* di bawah).

Semua konten berupa file JSON di folder `content/`:

- `reviews/<slug>.json` — satu file per review. Nama file = alamat halaman (`/review/<slug>/`).
  Baris `specs` dipakai untuk **tabel perbandingan**, jadi gunakan nama baris yang sama untuk produk sekategori.
- `guides/<slug>.json` — artikel panduan.
- `promos/<judul>.json` — promo & welcome bonus: tampil di `/promo/`, di review produk terkait, kategori, dan beranda, serta menjadi kelebihan otomatis. Welcome bonus juga mengisi baris "Welcome bonus" di spesifikasi/perbandingan. Tanggal berakhir opsional; setelah lewat, pindah ke "Promo berakhir".
- `news/<tanggal>-<judul>.json` — berita terkini: tampil di news ticker di bawah header (10 terbaru) dan di `/berita/`.
- `pages/<slug>.json` — halaman statis seperti Tentang dan Disclaimer, tampil di `/<slug>/` dan di footer.
- `categories.json`, `links.json` (link pendek), `site.json` (info situs).

Build bersifat **toleran**: konten yang rusak (JSON tidak valid, kategori sudah dihapus, tanggal salah,
nama halaman bentrok dengan sistem) dilewati dengan peringatan, bukan menggagalkan seluruh situs.
Peringatan tampil sebagai kotak kuning di tab **Actions** GitHub.

Isi artikel (`body`) ditulis dalam Markdown: `## Subjudul`, `### Subjudul kecil`, `**tebal**`, `*miring*`,
`[link](https://...)`, daftar `- butir`, dan gambar `![keterangan](/img/nama-file.jpg)`.

> Review dengan `"sample": true` adalah **konten contoh dengan produk fiktif** (tampil dengan label "Contoh").

## Kalkulator poin

`/kalkulator/` membandingkan estimasi perolehan poin/Reward/miles per tahun berdasarkan belanja per bulan.
Aturannya diambil dari kolom **Aturan perolehan poin** di setiap review (admin → Review): satuan, nilai Rupiah
per satuan, iuran, dan perolehan per Rp1 juta belanja per kategori. Perubahan terjadwal ditambahkan sebagai
periode baru dengan tanggal "Berlaku mulai".

Bagian **"Punya beberapa kartu?"** memilihkan kartu terbaik untuk tiap kategori belanja dari kartu yang
dicentang pembaca, dengan tujuan nilai Rupiah atau KrisFlyer miles (memakai "Konversi ke KrisFlyer miles").

## Counter pengunjung

Counter sendiri di Cloudflare (folder `worker-counter/`): Worker + database D1, tanpa cookie dan tanpa
menyimpan IP. Satu kunjungan per halaman per sesi browser; bot dan halaman pencarian/404 tidak dihitung.
Review & panduan menampilkan "👁 X kali dilihat", footer menampilkan total kunjungan.

Deploy otomatis lewat GitHub Actions (`.github/workflows/deploy-counter.yml`) setiap ada perubahan di
`worker-counter/`, atau manual dari tab Actions. Butuh secret repo `CLOUDFLARE_API_TOKEN` (template
"Edit Cloudflare Workers" + izin D1 Edit) dan `CLOUDFLARE_ACCOUNT_ID`. URL Worker tampil di ringkasan job.
Lalu isi URL Worker di admin → Pengaturan → Info situs → **URL counter pengunjung**.

## Halaman admin

`/admin/` memakai [Sveltia CMS](https://github.com/sveltia/sveltia-cms). Setiap kali disimpan, perubahan menjadi
commit di repo ini dan situs ter-deploy ulang otomatis (±1–2 menit).

Login (sekali per perangkat):
1. Buat token di GitHub → Settings → Developer settings → **Fine-grained tokens** → *Generate new token*.
   - Repository access: **Only select repositories** → `qviu/umichael`
   - Permissions → Repository → **Contents: Read and write**
2. Buka https://michael.asia/admin/ → **Sign In Using Access Token** → tempel token.

Jangan bagikan token. Kalau bocor, hapus di halaman token GitHub lalu buat yang baru.

## Halaman yang dihasilkan

Beranda, halaman per kategori (dengan tabel perbandingan), halaman review, panduan, pencarian, Tentang, Disclaimer, 404, `sitemap.xml`, dan `robots.txt`.

## Deploy

Upload isi folder `dist/` ke hosting statis apa pun (Netlify, Vercel, Cloudflare Pages, GitHub Pages, atau cPanel).
Build command: `npm run build`, output directory: `dist`. Arahkan domain `michael.asia` ke hosting tersebut.

## Pemendek link (michaelasia.com)

Tulis link di `content/links.mjs`, contoh `"bca-jcb": "/review/kartu-kredit-bca-jcb-black/"`
→ `michaelasia.com/bca-jcb` mengarah ke halaman review itu. `npm run build` juga membangun `dist-short/`
dan memberi peringatan bila halaman tujuan belum ada. Huruf besar/kecil dan `_` diabaikan (`/BCA_JCB` tetap jalan).

Preview: `npm run serve:short` → http://localhost:8081/bca-jcb

Hosting: repo terpisah `qviu/michaelasia` berisi satu workflow yang mengambil repo ini (publik, tanpa token),
menjalankan `build-short.mjs`, dan menerbitkannya ke GitHub Pages dengan domain `michaelasia.com`.
Workflow itu jalan otomatis setiap jam; untuk langsung memperbarui, buka tab **Actions** di repo
`qviu/michaelasia` → *Deploy link pendek* → **Run workflow**.

## Gambar

Lewat admin: kolom **Foto utama**, **Galeri**, atau tombol gambar di editor **Isi artikel** — file otomatis
tersimpan di `content/images/`.

Manual: taruh file di `content/images/` (huruf kecil tanpa spasi, mis. `bca-jcb-black.jpg`), lalu di file review:
```json
"image": "bca-jcb-black.jpg",
"imageCaption": "Kartu BCA JCB Black",
"gallery": [{ "file": "lounge.jpg", "caption": "JCB Lounge di Narita" }]
```
Gambar di tengah artikel: tulis `![Keterangan](/img/nama-file.jpg)` sebagai paragraf tersendiri di `body`.

Build memberi peringatan bila file tidak ditemukan atau lebih dari 600 KB. Ukuran ideal: lebar 1200–1600 px, < 300 KB.
Untuk preview link di WhatsApp/Facebook, gunakan JPG/PNG (SVG tidak didukung di sana).
Upload dari HP: buka repo di github.com → folder `content/images` → **Add file → Upload files**.

## Carousel Instagram

Jika ada versi kartu berlatar transparan bernama `<nama-foto>-card.webp` (atau `.png`) di `content/images/`,
sampul, Story, dan Status WhatsApp memakai versi itu agar kartu tampil rapi tanpa kotak latar.

```bash
node instagram.mjs kartu-kredit-bca-jcb-black
```
Membuat 5 slide persegi 1080×1080 (tambahkan `--portrait` untuk 1080×1350) (sampul, fakta utama, kelebihan, kekurangan, kesimpulan + link pendek), `story.jpg` 1080×1920, `caption.txt`, serta `whatsapp-status.jpg` + `whatsapp-status.txt` untuk Status WhatsApp
di `instagram/<slug>/`. Sumbernya file review yang sama di `content/reviews/`.
