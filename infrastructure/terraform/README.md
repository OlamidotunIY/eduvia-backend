# Eduvia AWS Single-Node K3s Deployment

Deploys the complete Eduvia stack (`eduvia-app`, `eduvia-ai`, `mysql`, `redis`, `elasticsearch`, `tempo`, `prometheus`, `grafana`, `traefik`) onto a single **AWS `t4g.large` Persistent Spot EC2 instance** (2 vCPU, 8 GiB RAM, ARM64) with **40 GiB `gp3` SSD**, **5-minute S3 MySQL backups**, **auto-shutdown safety timer**, and **automatic Cloudflare DNS updates** (no Elastic IP idle fee).

---

## 1. Prerequisites (Local Windows / macOS / Linux)

1. **AWS CLI v2** installed and authenticated:
   ```powershell
   winget install Amazon.AWSCLI
   aws configure
   ```
2. **Terraform** `>= 1.5.0`
3. **OpenSSH** (`id_rsa_aws` or `id_rsa_azure` in `%USERPROFILE%\.ssh\`)
4. **Cloudflare DNS API Token** (optional, required for automatic DNS sync on `make start`)

---

## 2. One-Time Setup

1. Copy the Terraform variables template and fill in your SSH public key and a globally unique S3 bucket name:
   ```powershell
   Copy-Item infrastructure\terraform-aws\terraform.tfvars.example infrastructure\terraform-aws\terraform.tfvars
   ```
2. Copy the Cloudflare env template and fill in your token + zone ID:
   ```powershell
   Copy-Item infrastructure\tls\cloudflare.env.example infrastructure\tls\cloudflare.env
   ```
   Required Cloudflare values in `infrastructure/tls/cloudflare.env`:
   - `CF_API_TOKEN`: API Token scoped **only** to `Zone -> DNS -> Edit` for `eduvia.name.ng`
   - `CF_ZONE_ID`: Your `eduvia.name.ng` Zone ID (Cloudflare Dashboard → Overview → right sidebar)
   - `CF_RECORDS`: `api.eduvia.name.ng,metrics.eduvia.name.ng`
   - `CF_PROXIED`: `true`

---

## 3. Daily Commands (from `eduvia-backend/`)

```bash
# Provision (first time) or wake stopped Spot EC2, sync Cloudflare DNS, and deploy if fresh:
make start

# Deploy/update Eduvia Backend + S3 backup CronJob (includes Docker/K3s GC):
make deploy-stack

# Deploy/update Eduvia AI (from ../eduvia-ai, includes Docker/K3s GC):
cd ../eduvia-ai && make deploy-stack

# Configure TLS origin certificate on K3s (after first start):
make configure-tls

# Trigger an immediate verified MySQL -> S3 backup:
make backup-db

# Restore latest (or specific RESTORE_KEY=history/...) MySQL dump from S3:
make restore-db

# Take an EBS disk snapshot (keeps newest 3):
make snapshot-ebs

# Check remaining uptime before auto-shutdown, or pause it for this session:
make auto-shutdown-status
make keepalive

# Run mandatory verified S3 backup, then stop EC2 ($0.00/hr compute, no destroy):
make stop
```

---

## 4. Safety & Cost Controls Wired Automatically

* **Persistent Spot (`stop` on interruption):** `t4g.large` Spot (~$0.02–$0.03/hr while running, **$0.00/hr when stopped**).
* **No Idle Public IPv4 Fee:** Uses an ephemeral public IPv4 (released when stopped = **$0.00/mo** idle). `make start` and `eduvia-cf-dns.service` automatically update Cloudflare A records on every boot.
* **40 GiB `gp3` EBS SSD (~$3.20/mo):** Preserves K3s, MySQL, Redis, Elasticsearch, and Grafana across `make stop` / `make start`.
* **5-Minute Verified S3 Backup (`mysql-s3-backup` CronJob):** Runs `mysqldump --single-transaction --routines --triggers`, checks `gzip -t` and `"Dump completed"`, and uploads to `s3://<bucket>/latest.sql.gz` + `history/` (auto-expired after 14 days).
* **Safe `make stop`:** Runs `backup-db` first and **aborts stopping** if the backup fails.
* **Auto-Shutdown Timer (`360` min default):** Automatically runs a verified S3 backup and powers off the EC2 instance if left running past `auto_shutdown_minutes`.
* **Garbage Collection:** Both `eduvia-backend/Makefile` and `eduvia-ai/Makefile` prune Docker build caches/images and K3s unused images after every deploy, plus a daily `eduvia-gc.timer` and Kubelet GC thresholds (`75%` high / `60%` low).
