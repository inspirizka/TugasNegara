# PantauToko

Aplikasi web ringan untuk memantau kumpulan tugas toko dan pengajuan approval, mengikuti kolom pada workbook `Link Branch.xlsx`. Ringkasan menghitung total tugas dan jumlah status pengerjaan pada seluruh toko.

Dashboard memakai Supabase Auth. Semua akun toko dapat melihat matriks capaian seluruh toko (helicopter view), tetapi hanya dapat mengubah status assignment tokonya sendiri. Akun `SUPERADMIN` dapat melihat semua toko dan membuat tugas. Kebijakan Row Level Security di database menjadi pembatas utamanya.

## Sambungkan ke Supabase

1. Buat project Supabase, lalu buka **SQL Editor**.
2. Jalankan isi `schema.sql`. Script membuat tabel 15 toko, tugas, assignment, approval, profil akses, dan kebijakan Row Level Security.
3. Salin **Project URL** dan **anon/public key** dari pengaturan API project.
4. Isi nilai `supabaseUrl` dan `supabaseAnonKey` di `config.js`.
5. Buka `index.html` melalui hosting web. Pengguna harus login; RLS membatasi akses sesuai profil site atau SUPERADMIN.

### Siapkan akun akses

Di Supabase **Authentication → Users**, buat akun untuk tiap toko dan satu akun admin. Pilih pembuatan pengguna dengan email dan kata sandi, lalu tandai email terkonfirmasi:

- Toko site `2065`: `site-2065@pantautoko.invalid`
- Ulangi pola `site-KODE@pantautoko.invalid` untuk 15 kode site.
- Admin: `superadmin@pantautoko.invalid`

Setelah akun dibuat, jalankan ulang `schema.sql`. Script akan menghubungkan akun berdasarkan email menjadi profil toko atau `SUPERADMIN`. Beri kata sandi berbeda kepada akun-akun tersebut dan sampaikan kredensial toko hanya kepada toko yang sesuai.

Menu **Approval** mencatat pengajuan dari toko. Toko hanya melihat/mengirim pengajuan miliknya; `SUPERADMIN` dapat melihat semua pengajuan dan mengubah status menjadi Menunggu, Disetujui, atau Ditolak. Kolom `direction` membedakan pengajuan masuk dari approval yang diberikan.

> Publishable/anon key memang boleh dipakai di browser. Jangan pernah memasukkan `secret` atau `service_role` key ke `config.js` atau GitHub. Akses data dibatasi Supabase Auth dan kebijakan RLS.

## Publikasikan dengan GitHub Pages

1. Buat repository GitHub baru, lalu unggah file `index.html`, `styles.css`, `app.js`, `config.js`, `schema.sql`, dan `README.md`.
2. Pastikan URL dan publishable/anon key Supabase sudah diisi pada `config.js` sebelum publikasi.
3. Di pengaturan repository, buka **Pages**, pilih branch utama dan folder root, lalu simpan.
4. Buka URL Pages yang diberikan GitHub.

File `config.js` berisi kunci publik Supabase. Kunci itu boleh berada di browser; akses data dibatasi oleh Supabase Auth dan Row Level Security, bukan dengan menyembunyikan kunci.
