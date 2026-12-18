# PantauToko

Aplikasi web ringan untuk memantau kumpulan tugas toko dan pengajuan approval, mengikuti kolom pada workbook `Link Branch.xlsx`. Ringkasan menghitung total tugas dan jumlah status pengerjaan pada seluruh toko.

Sebelum dashboard dibuka, pengguna diminta memasukkan salah satu dari 15 kode site yang terdaftar. Akses diingat selama tab browser terbuka.

## Jalankan sebagai demo

Buka `index.html` di browser. Tanpa konfigurasi Supabase, aplikasi berjalan dalam mode demo dan menyimpan perubahan di browser tersebut saja.

## Sambungkan ke Supabase

1. Buat project Supabase, lalu buka **SQL Editor**.
2. Jalankan isi `schema.sql`. Script membuat tabel 15 toko, tugas (tanggal instruksi, tautan, PIC, deadline, prioritas), status per toko, serta approval (toko/site, pengaju, waktu pengajuan/keputusan, status, tautan, prioritas, dan ringkasan).
3. Salin **Project URL** dan **anon/public key** dari pengaturan API project.
4. Isi nilai `supabaseUrl` dan `supabaseAnonKey` di `config.js`.
5. Buka `index.html` melalui hosting web. Semua orang yang memakai URL project dan konfigurasi yang sama akan melihat data yang sama.

Menu **Approval** mencatat pengajuan dari toko dan memungkinkan status diubah ke Menunggu, Disetujui, atau Ditolak. Kolom `direction` di database membedakan pengajuan masuk dari catatan yang diberikan keluar.

> `anon` key memang boleh digunakan di browser; jangan pernah memasukkan `service_role` key ke `config.js` atau ke GitHub. Kebijakan di `schema.sql` mengizinkan siapa pun yang memiliki konfigurasi aplikasi untuk membaca dan mengubah data. Cocok untuk prototipe/internal sederhana; untuk pemakaian publik atau data sensitif, tambahkan login dan kebijakan akses berdasarkan pengguna.

## Publikasikan dengan GitHub Pages

1. Buat repository GitHub baru, lalu unggah file `index.html`, `styles.css`, `app.js`, `config.js`, dan `schema.sql`.
2. Pastikan URL dan anon key Supabase sudah diisi pada `config.js` sebelum publikasi.
3. Di pengaturan repository, buka **Pages**, pilih branch utama dan folder root, lalu simpan.
4. Buka URL Pages yang diberikan GitHub.

File `config.js` berisi kunci publik Supabase. Repository publik berarti URL dan kunci tersebut dapat dilihat siapa saja; perlindungan data tetap bergantung pada kebijakan Row Level Security di Supabase.

Form kode site ini merupakan penghalang tampilan sederhana di browser. Karena kode validasi berada pada JavaScript situs publik, ini bukan pengamanan data yang kuat. Untuk membatasi data per toko secara aman, diperlukan login/server-side validation dan kebijakan akses database per toko.
