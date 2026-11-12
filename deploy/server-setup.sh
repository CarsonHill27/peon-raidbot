#!/usr/bin/env bash
# One-time setup for a fresh Ubuntu server (used for the AWS Lightsail box; works on any Ubuntu 22.04/24.04 server).
# Run it as the default "ubuntu" user AFTER the bot's files have been uploaded to ~/raidbot-upload:
#     bash ~/raidbot-upload/deploy/server-setup.sh
# It is safe to run again later — that's also how you apply an update after uploading new files.
set -euo pipefail

APP=/opt/raidbot
SRC="$HOME/raidbot-upload"
[ -f "$SRC/package.json" ] || { echo "Upload the bot's files to $SRC first."; exit 1; }

echo "== 1/6 System updates and tools =="
# Small servers (512 MB) need a little swap space so installs don't run out of memory.
if [ "$(free -m | awk '/^Mem:/{print $2}')" -lt 900 ] && ! sudo swapon --show | grep -q /swapfile; then
  sudo fallocate -l 1G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile >/dev/null && sudo swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
fi
sudo apt-get update -y
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y curl ca-certificates sqlite3 unattended-upgrades rsync
# Security patches install themselves from now on.
sudo dpkg-reconfigure -f noninteractive unattended-upgrades

echo "== 2/6 Node.js 22 =="
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi
node -v

echo "== 3/6 A locked-down user for the bot =="
id raidbot >/dev/null 2>&1 || sudo useradd --system --create-home --home-dir /home/raidbot --shell /usr/sbin/nologin raidbot
sudo mkdir -p "$APP" "$APP/data" "$APP/backups"

echo "== 4/6 Install the bot =="
# Code is replaced; the saved data, backups and the .env secrets file on the server are never touched by an update.
sudo rsync -a --delete --exclude node_modules --exclude data --exclude backups --exclude .env --exclude .git "$SRC"/ "$APP"/
# First install only: bring over the data file and settings if they were uploaded.
[ -f "$APP/data/raidbot.db" ] || { [ -f "$SRC/data/raidbot.db" ] && sudo cp "$SRC/data/raidbot.db" "$APP/data/"; } || true
[ -f "$APP/.env" ] || { [ -f "$SRC/.env" ] && sudo cp "$SRC/.env" "$APP/.env"; } || true
[ -f "$APP/.env" ] || sudo cp "$APP/.env.example" "$APP/.env"
sudo chown -R raidbot:raidbot "$APP"
sudo chmod 600 "$APP/.env"          # only the bot's user can read the token
sudo -u raidbot bash -c "cd $APP && npm ci --omit=dev --no-fund --no-audit"

echo "== 5/6 Start on boot, restart on crash =="
sudo tee /etc/systemd/system/raidbot.service >/dev/null <<UNIT
[Unit]
Description=<peon> Raid Bot
After=network-online.target
Wants=network-online.target

[Service]
User=raidbot
WorkingDirectory=$APP
ExecStart=/usr/bin/node --disable-warning=ExperimentalWarning src/index.js
Restart=always
RestartSec=10
# Sandboxing: the bot can only write to its own data folder.
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
ReadWritePaths=$APP/data

[Install]
WantedBy=multi-user.target
UNIT
sudo systemctl daemon-reload
sudo systemctl enable raidbot >/dev/null

echo "== 6/6 Nightly backup of the data file (kept 14 days) =="
sudo tee /etc/cron.d/raidbot-backup >/dev/null <<CRON
15 9 * * * raidbot sqlite3 $APP/data/raidbot.db ".backup '$APP/backups/raidbot-\$(date +\%F).db'" && find $APP/backups -name 'raidbot-*.db' -mtime +14 -delete
CRON

if sudo grep -q '^DISCORD_TOKEN=.\+' "$APP/.env"; then
  sudo -u raidbot bash -c "cd $APP && node src/deploy-commands.js" || true
  sudo systemctl restart raidbot
  sleep 4
  sudo systemctl --no-pager --lines=8 status raidbot || true
  echo
  echo "Done. The bot is running and will start by itself after a reboot."
else
  echo
  echo "Almost done. The bot's token isn't on this server yet. Paste it in with:"
  echo "    sudo nano $APP/.env        (put it after DISCORD_TOKEN=, then Ctrl+O, Enter, Ctrl+X)"
  echo "then start the bot with:"
  echo "    sudo systemctl restart raidbot"
fi
echo "Handy:  logs → sudo journalctl -u raidbot -n 50     stop → sudo systemctl stop raidbot"
