# Panduan Deploy ke Server Pribadi (Ubuntu + Docker + HTTPS)

Aplikasi berjalan dalam 3 container Docker:

| Container | Isi |
|---|---|
| `web` | Caddy: menyajikan aplikasi + **HTTPS otomatis** (Let's Encrypt) + meneruskan `/api` ke backend |
| `backend` | FastAPI (Python) |
| `mongo` | Database MongoDB 7 (tidak dibuka ke internet) |

## 0. Spesifikasi yang disarankan

- **OS: Ubuntu Server 24.04 LTS (minimal)** — ringan, didukung update keamanan sampai 2029.
- VPS minimal **1 vCPU, 1 GB RAM, 10 GB disk** (2 GB RAM lebih nyaman).
- CPU harus mendukung **AVX** (syarat MongoDB 5+; hampir semua VPS modern sudah). Lihat "Masalah umum" bila tidak.

## 1. Arahkan domain ke server

Di pengaturan DNS domain Anda, buat **A record**:

```
tagihan.namausaha.com  →  IP-publik-server
```

Tunggu sampai `ping tagihan.namausaha.com` menunjukkan IP server Anda.

## 2. Salin kode ke server

Unduh kode dari Emergent (tombol *Download code* atau *Save to GitHub*), lalu di server:

```bash
# via GitHub
git clone https://github.com/dickon998-ui/Tagihan-wifi-baru.git tagihan-wifi
# atau via scp dari komputer Anda
scp -r folder-kode user@IP-server:~/tagihan-wifi
```

## 3. Siapkan server (sekali saja)

```bash
cd ~/tagihan-wifi/deploy
sudo bash install-server.sh
```

Skrip ini: update Ubuntu, pasang Docker resmi, buka firewall (SSH/80/443), aktifkan update keamanan otomatis, dan membuat swap 2 GB. **Logout lalu login lagi** setelahnya.

## 4. Isi konfigurasi

```bash
cd ~/tagihan-wifi/deploy
cp .env.example .env
nano .env
```

Isi `DOMAIN`, `ACME_EMAIL`, dan **ganti `ADMIN_PASSWORD`** dengan password unik
yang kuat. Buat password di server dengan `openssl rand -base64 32`; jangan
simpan file `.env` di Git atau kirim password lewat chat.
Akun admin ini dibuat otomatis saat pertama kali aplikasi berjalan (hanya jika belum ada akun).

## 5. Jalankan

```bash
docker compose up -d --build
docker compose ps        # semua harus "running"/"healthy"
docker compose logs -f web   # lihat proses sertifikat HTTPS (Ctrl+C untuk keluar)
```

Build pertama butuh ±5–10 menit. Buka **https://tagihan.namausaha.com** lalu login dengan admin dari `.env`.
Setelah login, buka menu **Pengaturan** untuk mengisi nama usaha, logo, alamat, dan rekening.

Di menu **Pengaturan → Akun Petugas**, admin dapat membuat akun terpisah untuk setiap
petugas. Pembayaran akan mencatat nama akun yang memasukkannya. Menu **Riwayat
Aktivitas** mencatat petugas serta rincian saat pembayaran dihapus, pelanggan
dihapus, atau status langganan berubah.
Pembayaran lama yang tercatat sebelum fitur ini tersedia tidak memiliki nama petugas.

Di menu **Pelanggan**, pelanggan dapat dinonaktifkan tanpa menghapus profil atau
riwayat pembayarannya. Pelanggan nonaktif tidak masuk daftar tagihan aktif dan
tidak dapat menerima pembayaran baru; riwayat status mencatat petugas serta
waktu perubahan. Pelanggan dapat diaktifkan kembali dari daftar nonaktif.

## Akses sementara lewat IP lokal (HTTP)

Gunakan hanya pada jaringan tepercaya. Mode ini tidak memakai SSL, sehingga
password dan data yang dikirim tidak terenkripsi. Pastikan akses port 80
dibatasi ke jaringan lokal oleh firewall/router. `Caddyfile.local` juga
membatasi request ke nilai `LOCAL_ALLOWED_CIDR`; perangkat browser harus
berasal dari subnet yang diizinkan. Contoh subnet LAN: `192.168.1.0/24`.

Di `deploy/.env`, isi alamat IP server untuk HTTP, batasi HTTPS ke komputer
server, dan isi subnet perangkat LAN:

```dotenv
WEB_HTTP_BIND_IP=<IP-LAN-SERVER>
WEB_HTTPS_BIND_IP=127.0.0.1
LOCAL_ALLOWED_CIDR=<SUBNET-LAN>
```

Pastikan `DOMAIN` dan `ACME_EMAIL` tetap terisi karena Compose memerlukannya,
meskipun mode lokal tidak menggunakannya. Jalankan dari folder `deploy`:

```bash
docker compose -f docker-compose.yml -f docker-compose.local.yml up -d --build
docker compose -f docker-compose.yml -f docker-compose.local.yml ps
```

Buka `http://<IP-LAN-SERVER>` (bukan `https://`). Untuk kembali ke mode domain
HTTPS, set kedua nilai `WEB_*_BIND_IP` ke `0.0.0.0`, lalu jalankan
`docker compose up -d --build` tanpa file override lokal.

> Data contoh (12 pelanggan demo) **tidak** dimasukkan di server. Bila ingin mencoba dengan data demo:
> `docker compose exec backend python seed.py` (hapus nanti lewat aplikasi).

## 6. Backup otomatis tiap malam

```bash
crontab -e
# tambahkan baris ini (backup jam 02:00, simpan 14 terakhir di deploy/backups/):
0 2 * * * cd /home/USER-ANDA/tagihan-wifi/deploy && bash backup.sh >> backups/backup.log 2>&1
```

Pulihkan: `bash restore.sh backups/tagihan-YYYYMMDD-HHMMSS.archive.gz`.
Sebaiknya salin folder `backups/` ke tempat lain (Google Drive, komputer) secara berkala.

## 7. Update aplikasi

Tarik kode terbaru dari Git, lalu:

```bash
cd ~/tagihan-wifi
git pull --ff-only
cd ~/tagihan-wifi/deploy
bash update.sh     # backup dulu, lalu build ulang & restart
```

Update keamanan Ubuntu sudah otomatis. Sesekali jalankan `sudo apt update && sudo apt upgrade -y` lalu `sudo reboot`.

## Perintah berguna

| Keperluan | Perintah |
|---|---|
| Status | `docker compose ps` |
| Log backend | `docker compose logs -f backend` |
| Restart semua | `docker compose restart` |
| Hentikan | `docker compose down` (data tetap aman di volume) |
| Lupa password admin | `docker compose exec mongo mongosh tagihan_wifi --eval 'db.users.deleteMany({})'` lalu `docker compose restart backend` → admin dibuat ulang dari `.env` |

## Masalah umum

- **HTTPS gagal / "certificate" error** — pastikan DNS sudah mengarah ke server dan port 80 & 443 terbuka (juga di firewall panel VPS).
- **MongoDB tidak mau jalan ("AVX")** — CPU VPS tidak mendukung AVX. Ubah `image: mongo:7.0` menjadi `image: mongo:4.4` di `docker-compose.yml`, dan ganti healthcheck `mongosh` menjadi `mongo`.
- **Build frontend kehabisan memori** — pastikan swap aktif (`swapon --show`); skrip instal sudah membuatnya.
