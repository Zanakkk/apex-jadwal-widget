# apex-jadwal-widget

GitHub Action yang tiap jam mengambil jadwal reservasi minggu ini dari ApexRecord
dan menyimpan rekapnya di `data/jadwal.json` untuk widget iPhone.

- Login memakai GitHub Secrets `APEX_EMAIL` dan `APEX_PASSWORD`
  (Settings → Secrets and variables → Actions). Password tidak pernah ditulis di repo.
- Yang disimpan hanya tanggal, jam, status, dan nama dokter — **tanpa** nama,
  telepon, NIK, atau catatan pasien.
- Jalankan manual: tab **Actions** → *Ambil jadwal ApexRecord* → **Run workflow**.
