# CICERO — Patch 31 temuan moderate

Tanggal: 3 Desember 2026 WIB. Status: kelima rilis patch aktif.

## Hasil audit produksi

Sebelum patch: frontend7, backend6, Fetch3, Report10, Telegram5 (31 entri paket lintas komponen; termasuk efek dependency turunan, bukan31 advisory unik).

Sesudah patch: **npm audit --omit=dev: 0 temuan pada masing-masing kelima komponen**. Audit ini tidak menjamin seluruh sistem bebas kerentanan dan tidak mencakup paket dev/OS di luar cakupan patch.

## Patch yang diterapkan

- UUID11.1.1 menutup buffer bounds check dan menghilangkan rantai advisory pada ExcelJS, Sequelize, node-cron, Google API, BullMQ, dan gaxios. Format UUID tetap; jalur CommonJS dan generator UUID Sequelize diuji.
- qs6.16.1: penanganan input/array yang dapat menyebabkan DoS.
- Moment2.31.0: validasi nama locale untuk mencegah path traversal.
- Morgan1.12.1: patch injeksi/pemalsuan log.
- Dottie2.0.7: patch prototype pollution.
- Fetch music-metadata11.16.1: patch parser MP4/EBML/APEv2.
- Frontend Glob15.0.0: patch cancellation traversal dan pembatasan ekspansi ignore pattern. Versi13.0.7 belum cukup karena advisory tambahan; tidak dipakai pada rilis akhir.
- Report override link-preview-js mengikuti dependency langsung6.0.1 secara eksplisit, menyelesaikan konflik optional peer Baileys tanpa menurunkan ke versi rentan.
- Tidak menjalankan npm audit fix --force, tidak menurunkan ExcelJS/Sequelize, dan tidak memigrasikan scheduler node-cron mayor.

## Verifikasi

- 239 tes terarah lulus: frontend42, backend73, Fetch27, Report34, Telegram63.
- Build frontend produksi lulus:58 halaman; lint frontend0error/510warning lama, backend lint lulus.
- ExcelJS ZIP baca/tulis pada frontend, XLSX Report, Sequelize UUID default, cron schedule/stop dan konstruksi Google client lulus secara offline. PDF berhasil dibuat; tidak ada kirim uji ke penerima eksternal.
- npm ls produksi depth0 bersih pada kelima rilis.
- Kelima proses PM2 online pada path baru,0restart setelah aktivasi. PM2 disimpan.
- Backend health/ready200, DB/Redis sehat; HTTP roster unit/parent200, outsider403, roster aktif160. Tidak ada penulisan personel; sesi uji Redis sementara dibersihkan.
- Frontend login lokal/publik200; tiga halaman terlindungi307 tanpa sesi pada kandidat, /users307 sesudah aktivasi.
- Fetch dan Report berhasil tersambung kembali ke WhatsApp dengan satu pemilik sesi; tidak reset/pairing ulang.
- Empat bot Telegram mulai dan masing-masing getMe berhasil. Satu error jaringan fetch sementara terlihat saat startup; tidak ada konflik409. Ini bukan pengujian kirim/terima pesan end-to-end.
- Roster Ditbinmas tetap39Polres/39Kasat/tanpa client Satlantas. Manifest cron/policy Kediri dan query scope dipertahankan byte-identik dengan rilis sebelumnya. Laporan yang dimatikan tetap off; amplifikasi tidak diubah.
- Tes terarah bukan full suite. Kegagalan baseline yang tercatat pada laporan sebelumnya tidak diklaim diperbaiki oleh patch dependency ini; browser login berautentikasi, pengiriman nyata dan restore backup tidak diuji ulang.

## Rilis dan rollback

- frontend: `/home/cicero/frontend-releases/20261203-dependencies-v2`
- backend: `/home/cicero/apps/backend-releases/backend-release-20261203-dependencies-v2`
- fetch: `/home/cicero/apps/worker-releases/fetch-20261203-dependencies-v2`
- report: `/home/cicero/apps/worker-releases/report-20261203-dependencies-v2`
- telegram: `/home/cicero/apps/worker-releases/telegram-20261203-dependencies-v2`

Rilis2Desember tetap tersedia. Config rollback privat berada di `/home/cicero/ops-backups/dependency-upgrade-20261203-v2/`. Stop/delete hanya proses target, start config `<nama>-rollback.config.cjs` melalui `/home/cicero/bin/pm2-cicero`, verifikasi readiness, lalu save. Jangan menjalankan dua pemilik sesi/poller. Auth state tetap pada lokasi sebelumnya, tidak diganti. Snapshot auth sebelumnya tetap privat; jangan restore otomatis karena key sesi sudah berkembang.

Patch manifest/lock tersedia bersama dokumen ini. Tidak memuat environment, kredensial atau backup database. Tidak ada perubahan data personel/status client maupun kebijakan laporan.
