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
