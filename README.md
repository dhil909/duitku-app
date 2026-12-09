# DuitKu Android (APK offline)

Folder ini berisi source DuitKu yang sudah disiapkan untuk dibangun menjadi APK Android melalui GitHub Actions.

## Yang disiapkan
- Aplikasi web dibundel ke folder `www` oleh Vite.
- Tampilan tidak mengambil Google Fonts dari internet; font memakai fallback sistem agar tetap tampil offline.
- Capacitor Android dan Local Notifications disertakan sebagai dependency.
- GitHub Actions membangun APK debug di cloud, jadi HP tidak perlu menjalankan Gradle.

## Cara build lewat HP
1. Upload seluruh isi folder ini ke root repository GitHub kamu (timpa file aplikasi lama jika diminta; jangan hapus file data/backup milikmu).
2. Pastikan branch repository bernama `main` atau `master`.
3. Buka tab **Actions** di repository GitHub.
4. Pilih workflow **Build DuitKu APK**.
5. Tekan **Run workflow** lalu konfirmasi.
6. Tunggu sampai workflow selesai dengan tanda centang hijau.
7. Buka hasil run, cari bagian **Artifacts**, lalu unduh `DuitKu-APK`.
8. Ekstrak ZIP artifact dan pasang `app-debug.apk` di Android. Jika diminta, izinkan instalasi dari sumber tersebut.

## Catatan
- Build pertama dapat memerlukan beberapa menit.
- APK debug cocok untuk instalasi dan pengujian pribadi. Distribusi publik memerlukan APK/AAB release yang ditandatangani.
- Data transaksi disimpan lokal di perangkat. Backup data sebelum menghapus aplikasi atau membersihkan penyimpanan aplikasi.
- Pengingat memakai notifikasi lokal Android; izin notifikasi harus diberikan saat diminta.
