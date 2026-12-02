# Aktivasi Portal Akses SIMTS PW VIII

## Fitur pada tahap ini
- Login dengan nomor HP dan kata sandi.
- Pendaftaran pengelola Pimda, Cabang, dan Unit.
- Semua pendaftaran berstatus menunggu persetujuan.
- Hanya Super Admin PW yang dapat menyetujui atau menolak.
- Super Admin dapat menambahkan data Cabang di bawah Pimda dan Unit di bawah Cabang.
- Akun yang belum disetujui tidak dapat masuk ke area pengelola.

## Pengaturan wajib Supabase Auth
Buka Dashboard proyek `simts-pw8-sumut`:
1. Authentication → Sign In / Providers.
2. Aktifkan provider **Phone**.
3. Pada pengaturan Phone, nonaktifkan **Confirm phone** (tidak memakai OTP).
4. Pastikan pendaftaran pengguna baru diizinkan.
5. Simpan perubahan.

Supabase menggunakan format nomor internasional E.164 di Auth. Form akan mengubah nomor Indonesia yang diawali 08 menjadi +628.

> Catatan keamanan: karena konfirmasi nomor HP dimatikan, sistem tidak membuktikan kepemilikan nomor. Super Admin harus memeriksa identitas dan wilayah pendaftar sebelum menyetujui akun. Jangan mengaktifkan akun Super Admin lewat pendaftaran publik.

## Membuat akun Super Admin pertama
Buat akun pertama melalui Dashboard Supabase, bukan melalui pendaftaran publik:
1. Authentication → Users → Add user.
2. Masukkan nomor HP Super Admin dalam format `+6285223070463` dan buat kata sandi sendiri.
3. Pastikan akun dibuat/ditandai confirmed sesuai opsi yang tersedia.
4. Setelah user dibuat, buka SQL Editor dan jalankan query berikut:

```sql
update public.profiles p
set role = 'super_admin',
    status = 'approved',
    organization_id = (select id from public.organizations where org_type = 'pw' order by created_at limit 1),
    approved_by = p.id,
    approved_at = now(),
    updated_at = now()
where p.phone = '+6285223070463';

update public.account_requests ar
set status = 'approved',
    reviewed_by = ar.user_id,
    reviewed_at = now(),
    review_note = 'Akun Super Admin PW pertama'
where ar.user_id = (
  select id from public.profiles where phone = '+6285223070463' limit 1
);
```

Setelah itu, login melalui `akses.html` menggunakan nomor HP dan kata sandi yang dibuat sendiri.

## Halaman portal
- `akses.html` — halaman login dan pendaftaran.
- `akses.js` — integrasi Supabase Auth, daftar permohonan, persetujuan, dan penambahan struktur wilayah.
- `akses.css` — tampilan responsif.
- `simts-config.js` — URL proyek dan publishable key (aman untuk frontend).

Jangan pernah menaruh `service_role` atau secret key di file frontend/GitHub.


## Format nama resmi organisasi saat pendaftaran
Pengurus mengisi nomor organisasi dan wilayah sendiri. Nama akan ditampilkan sebagai pratinjau dan dikirim ke Super Admin untuk diperiksa. Nama dan nomor baru diaktifkan setelah permohonan disetujui.

- Pimda: `PIMPINAN DAERAH [NOMOR PIMDA] [KABUPATEN/KOTA]`. Pendaftar memilih data kabupaten/kota Pimda yang sudah tersedia, lalu mengisi nomor Pimda dan nama kabupaten/kota.
- Cabang: `PIMPINAN CABANG [NOMOR CABANG] [KABUPATEN/KOTA]`. Pendaftar memilih Pimda induk, lalu mengisi nomor Cabang dan kabupaten/kota.
- Unit: `UNIT LATIHAN [NOMOR UNIT] CABANG [NOMOR CABANG] PIMDA [NOMOR PIMDA]`. Pendaftar memilih Pimda dan Cabang induk; nomor Cabang dan Pimda diambil dari data induk yang sudah disetujui.

Cabang dan Unit baru dibuat sebagai data nonaktif ketika pendaftaran dikirim. Keduanya baru aktif setelah Super Admin PW menyetujui akun. Dengan demikian, data wilayah yang belum diperiksa tidak dapat dipakai untuk pendaftaran turunan.
