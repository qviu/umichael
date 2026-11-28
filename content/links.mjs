// ============================================================
//  LINK PENDEK michaelasia.com
//  Format:  "kode": "tujuan"
//   - kode   : huruf kecil, angka, dan tanda minus (contoh: bca-jcb)
//   - tujuan : path di michael.asia (diawali "/") atau URL lengkap
//  Hasil: michaelasia.com/bca-jcb  →  https://michael.asia/review/...
//  Setelah mengubah file ini, jalankan:  npm run build
// ============================================================

export const shortDomain = "https://michaelasia.com";

export const links = {
  "bca-jcb": "/review/kartu-kredit-bca-jcb-black/",
  "bca-batik": "/review/kartu-kredit-bca-card-platinum-batik/",
  "bca-jcb-vs-batik": "/bandingkan/?p=kartu-kredit-bca-jcb-black,kartu-kredit-bca-card-platinum-batik",

  // Contoh lain (mengarah ke halaman yang sudah ada):
  "cashback": "/review/kartu-kredit-cashback-plus/",
  "kk": "/kategori/kartu-kredit/",
  "reksadana": "/kategori/reksa-dana/",
  "wifi": "/panduan/tips-wifi-rumah-lebih-kencang/",
};
