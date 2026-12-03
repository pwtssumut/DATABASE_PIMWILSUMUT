# Database Pimwil VIII Tapak Suci Sumut

Situs database organisasi (Pimda, cabang, unit latihan, pengurus, anggota).
Data disimpan di Supabase, bukan di repo ini. Repo ini hanya berisi tampilan situs.

Sebelum situs berfungsi, isi `config.js` dengan Project URL dan Publishable key dari Supabase
(Project Settings > API). Jangan pernah memakai kunci `service_role` atau `secret`.


## Redesign tampilan
Versi ini memperbarui tampilan menjadi portal institusi bergaya universitas (utility bar, masthead, navigasi, hero, kartu statistik, tabel dan footer).
Fungsi aplikasi, ID elemen HTML, JavaScript, dan koneksi Supabase dipertahankan.

Catatan keamanan:
- `config.js` hanya boleh berisi Project URL dan publishable/anon key Supabase.
- Jangan memasukkan `service_role` atau secret key ke file frontend.
- Atur Row Level Security (RLS) pada seluruh tabel Supabase sebelum situs dipublikasikan.


## Perbaikan akses ringkasan publik (3 Desember 2026)
- Dashboard publik membaca angka agregat melalui view ringkasan `member_public_stats` (implementasi agregat disimpan di skema privat), bukan membaca tabel privat `members` secara langsung.
- Tabel `members` tetap dilindungi RLS dan tidak dapat dibaca oleh pengunjung tanpa login.
- Direktori publik tetap hanya menampilkan nama, foto, tingkatan sabuk, dan asal daerah melalui `member_directory`.
- Migrasi database yang telah diterapkan tersedia di `supabase/migrations/20261203000100_fix_public_member_stats_access.sql`.

- Direktori anggota dan wasit memakai view `security_invoker`; pengunjung hanya diberi izin ke kolom publik yang diperlukan.
