#!/usr/bin/env bash
# Persiapan server Ubuntu 24.04 LTS: update sistem, Docker resmi, firewall, update keamanan otomatis, swap.
# Jalankan:  sudo bash install-server.sh
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then echo "Jalankan dengan sudo"; exit 1; fi

echo "==> Update sistem"
apt-get update
DEBIAN_FRONTEND=noninteractive apt-get -y upgrade
apt-get install -y ca-certificates curl gnupg ufw unattended-upgrades

echo "==> Pasang Docker Engine + Compose plugin (repo resmi Docker)"
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc
. /etc/os-release
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu ${VERSION_CODENAME} stable" \
  > /etc/apt/sources.list.d/docker.list
apt-get update
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
systemctl enable --now docker
if [ -n "${SUDO_USER:-}" ]; then usermod -aG docker "$SUDO_USER"; fi

echo "==> Firewall: SSH, HTTP, HTTPS"
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable

echo "==> Update keamanan otomatis"
dpkg-reconfigure -f noninteractive unattended-upgrades

echo "==> Swap 2 GB (membantu VPS RAM kecil saat build)"
if ! swapon --show | grep -q '/swapfile'; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo ""
echo "Selesai. Logout lalu login lagi agar user Anda bisa menjalankan 'docker' tanpa sudo."
docker --version
docker compose version
