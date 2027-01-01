TF_DIR = infrastructure/terraform
AWS_OPS = powershell -NoProfile -ExecutionPolicy Bypass -File infrastructure/scripts/aws-ops.ps1
SECRETS_SYNC = powershell -NoProfile -ExecutionPolicy Bypass -File infrastructure/scripts/sync-secrets.ps1 -Prefix /eduvia/eduvia-backend -Region eu-north-1
SSH_OPTIONS = -o BatchMode=yes -o ConnectTimeout=15 -o ServerAliveInterval=15 -o ServerAliveCountMax=2 -o StrictHostKeyChecking=no
MYSQL_TUNNEL_PORT ?= 3307
MYSQL_SERVICE ?= mysql
MYSQL_SERVICE_PORT ?= 3306
MYSQL_NAMESPACE ?= default
DEPLOY_ENV_FILE ?= .env.production
DEPLOY_BRANCH ?= main
CLOUDFLARE_ENV ?= infrastructure/tls/cloudflare.env
RESTORE_KEY ?= latest.sql.gz
SNAPSHOT_ON_STOP ?= false
FIREBASE_JSON := $(firstword $(wildcard infrastructure/Firebase/*.json))
FIREBASE_JSON_NAME := $(notdir $(FIREBASE_JSON))

ifeq ($(OS),Windows_NT)
    SSH = C:\Windows\sysnative\OpenSSH\ssh.exe
    SCP = C:\Windows\sysnative\OpenSSH\scp.exe
    RUN_MAKE = cmd /c "$(MAKE)"
    SSH_KEY ?= $(if $(wildcard $(USERPROFILE)\.ssh\id_rsa_aws),$(USERPROFILE)\.ssh\id_rsa_aws,$(USERPROFILE)\.ssh\id_rsa_azure)
    VM_IP = $(shell $(AWS_OPS) ip)
else
    SSH = ssh
    SCP = scp
    RUN_MAKE = $(MAKE)
    SSH_KEY ?= $(if $(wildcard ~/.ssh/id_rsa_aws),~/.ssh/id_rsa_aws,~/.ssh/id_rsa_azure)
    INSTANCE_ID = $(shell terraform -chdir=$(TF_DIR) output -raw instance_id)
    AWS_REGION = $(shell terraform -chdir=$(TF_DIR) output -raw aws_region)
    VM_IP = $(shell aws ec2 describe-instances --instance-ids $(INSTANCE_ID) --region $(AWS_REGION) --query "Reservations[0].Instances[0].PublicIpAddress" --output text)
endif

MYSQL_SERVICE_IP = $(shell $(SSH) $(SSH_OPTIONS) -i $(SSH_KEY) ubuntu@$(VM_IP) "sudo k3s kubectl -n $(MYSQL_NAMESPACE) get svc $(MYSQL_SERVICE) -o jsonpath='{.spec.clusterIP}'")

TLS_CERT ?= infrastructure/tls/api.eduvia.name.ng.pem
TLS_KEY ?= infrastructure/tls/api.eduvia.name.ng.key
LOG_TAIL ?= 200

.PHONY: start stop deploy-stack build-image build-backup-image prune-runtime-images \
        backup-db restore-db reset-db seed snapshot-ebs sync-dns configure-cloudflare configure-tls \
        status state ip pods ssh mysql-tunnel \
        logs logs-migrate logs-ai logs-mysql logs-redis logs-es logs-elasticsearch \
        logs-cron logs-backup logs-prometheus logs-tempo logs-grafana \
        keepalive auto-shutdown-status push-secrets pull-secrets list-secrets destroy-all

# 1. Start (or provision on first run) the AWS EC2 Spot instance and sync Cloudflare DNS
start:
ifeq ($(OS),Windows_NT)
	$(AWS_OPS) start
	@powershell -NoProfile -Command "$$ip = ($(AWS_OPS) ip); & '$(SSH)' $(SSH_OPTIONS) -i '$(SSH_KEY)' ubuntu@$$ip 'while ! command -v k3s >/dev/null 2>&1; do echo Waiting for K3s cloud-init...; sleep 5; done; while ! sudo k3s kubectl get node >/dev/null 2>&1; do echo Waiting for Kubernetes node...; sleep 5; done; sudo k3s kubectl get deployment eduvia-app >/dev/null 2>&1'; if ($$LASTEXITCODE -eq 0) { Write-Host '=> Existing K3s deployment is running.' } else { exit 42 }" || $(RUN_MAKE) deploy-stack
	@$(RUN_MAKE) auto-shutdown-status
else
	@echo "=> Starting instance $(INSTANCE_ID) in $(AWS_REGION)..."
	aws ec2 start-instances --instance-ids $(INSTANCE_ID) --region $(AWS_REGION) >/dev/null
	aws ec2 wait instance-running --instance-ids $(INSTANCE_ID) --region $(AWS_REGION)
	$(SSH) $(SSH_OPTIONS) -i $(SSH_KEY) ubuntu@$(VM_IP) "while ! command -v k3s >/dev/null 2>&1; do echo 'Waiting for K3s cloud-init...'; sleep 5; done; while ! sudo k3s kubectl get node >/dev/null 2>&1; do echo 'Waiting for Kubernetes node...'; sleep 5; done"
	@if $(SSH) $(SSH_OPTIONS) -i $(SSH_KEY) ubuntu@$(VM_IP) "sudo k3s kubectl get deployment eduvia-app >/dev/null 2>&1"; then \
		echo "=> Existing K3s deployment is running at $(VM_IP)."; \
	else \
		$(RUN_MAKE) deploy-stack; \
	fi
	@$(RUN_MAKE) auto-shutdown-status
endif

# 2. Deploy/update manifests, secrets, S3 backup CronJob, and Eduvia backend image
deploy-stack:
	$(if $(wildcard $(DEPLOY_ENV_FILE)),,$(error Missing deployment environment file: $(DEPLOY_ENV_FILE)))
	$(call require_vm_ip)
	@echo "=> Waiting for Docker and K3s on $(VM_IP)..."
	$(SSH) $(SSH_OPTIONS) -i $(SSH_KEY) ubuntu@$(VM_IP) "while ! command -v docker >/dev/null 2>&1; do echo 'Waiting for Docker...'; sleep 5; done; while ! command -v k3s >/dev/null 2>&1; do echo 'Waiting for K3s...'; sleep 5; done; while ! sudo k3s kubectl get node >/dev/null 2>&1; do echo 'Waiting for Kubernetes to be ready...'; sleep 5; done; echo 'Infrastructure is Ready!'"
ifneq ($(wildcard $(CLOUDFLARE_ENV)),)
	$(RUN_MAKE) configure-cloudflare
endif
	@echo "=> Syncing $(DEPLOY_ENV_FILE) to EC2..."
	@$(SCP) -O $(SSH_OPTIONS) -i $(SSH_KEY) $(DEPLOY_ENV_FILE) ubuntu@$(VM_IP):/tmp/.env.production
ifneq ($(strip $(FIREBASE_JSON)),)
	@$(SCP) -O $(SSH_OPTIONS) -i $(SSH_KEY) $(FIREBASE_JSON) ubuntu@$(VM_IP):/tmp/$(FIREBASE_JSON_NAME)
else
	@echo "=> No Firebase service-account JSON found; using placeholder Kubernetes secret."
endif
	@echo "=> Building Eduvia Backend and S3 Backup Docker images..."
	$(RUN_MAKE) build-image
	$(RUN_MAKE) build-backup-image
	@echo "=> Applying Kubernetes Secrets and AWS Backup ConfigMap..."
	$(SSH) $(SSH_OPTIONS) -i $(SSH_KEY) ubuntu@$(VM_IP) "export KUBECONFIG=/home/ubuntu/.kube/config && trap 'rm -f /tmp/.env.production' EXIT && sed -i 's/\r$$//' /tmp/.env.production && kubectl create secret generic eduvia-secrets --from-env-file=/tmp/.env.production --dry-run=client -o yaml | kubectl apply -f - && kubectl delete secret firebase-secrets --ignore-not-found && if [ -f '/tmp/$(FIREBASE_JSON_NAME)' ]; then kubectl create secret generic firebase-secrets --from-file=/tmp/$(FIREBASE_JSON_NAME) && rm -f /tmp/$(FIREBASE_JSON_NAME); else kubectl create secret generic firebase-secrets --from-literal=placeholder=true; fi && kubectl create configmap eduvia-aws-backup-config --from-env-file=/etc/eduvia/aws.env --dry-run=client -o yaml | kubectl apply -f -"
	@echo "=> Preparing MySQL, Redis, and Elasticsearch..."
	$(SSH) $(SSH_OPTIONS) -i $(SSH_KEY) ubuntu@$(VM_IP) "if [ ! -d 'eduvia' ]; then git clone https://github.com/OlamidotunIY/eduvia-backend.git eduvia; fi && cd eduvia && git fetch origin $(DEPLOY_BRANCH) && git checkout $(DEPLOY_BRANCH) && git pull --ff-only origin $(DEPLOY_BRANCH)"
	$(SSH) $(SSH_OPTIONS) -i $(SSH_KEY) ubuntu@$(VM_IP) "export KUBECONFIG=/home/ubuntu/.kube/config && kubectl apply -f eduvia/infrastructure/k8s/base/mysql-deployment.yaml -f eduvia/infrastructure/k8s/base/redis-deployment.yaml -f eduvia/infrastructure/k8s/base/elasticsearch-deployment.yaml"
	@echo "=> Waiting for MySQL to boot and accept connections..."
	@$(SSH) $(SSH_OPTIONS) -i $(SSH_KEY) ubuntu@$(VM_IP) "export KUBECONFIG=/home/ubuntu/.kube/config && while true; do POD=$$(kubectl get pod -l app=mysql -o jsonpath='{.items[0].metadata.name}' 2>/dev/null); if [ -n \"$$POD\" ]; then if kubectl exec $$POD -- mysqladmin ping -h 127.0.0.1 -u root -proot --silent 2>/dev/null; then break; fi; fi; echo 'Waiting for MySQL container...'; sleep 5; done; echo 'MySQL is fully ready!'"
	@echo "=> Restoring from S3 only if database is currently empty..."
	$(SSH) $(SSH_OPTIONS) -i $(SSH_KEY) ubuntu@$(VM_IP) "export KUBECONFIG=/home/ubuntu/.kube/config && . /etc/eduvia/aws.env && kubectl delete pod auto-restore --ignore-not-found && kubectl run auto-restore --rm --attach --restart=Never --image=eduvia/db-backup:latest --image-pull-policy=IfNotPresent --env=BACKUP_BUCKET=$$BACKUP_BUCKET --env=AWS_REGION=$$AWS_REGION --env=RESTORE_IF_EMPTY_ONLY=true --command -- /usr/local/bin/restore-mysql.sh"
	@echo "=> Applying Kubernetes Manifests (including 5-minute S3 backup CronJob)..."
	$(SSH) $(SSH_OPTIONS) -i $(SSH_KEY) ubuntu@$(VM_IP) "export KUBECONFIG=/home/ubuntu/.kube/config && IMAGE=$$(cat /tmp/eduvia-image) && kubectl apply -k eduvia/infrastructure/k8s/aws && kubectl set image deployment/eduvia-app prisma-migrate=$$IMAGE eduvia-app=$$IMAGE"
	@echo "=> Rolling out Eduvia application..."
	$(SSH) $(SSH_OPTIONS) -i $(SSH_KEY) ubuntu@$(VM_IP) "export KUBECONFIG=/home/ubuntu/.kube/config && kubectl rollout status deployment/eduvia-app --timeout=180s"
	@echo "=> Running initial S3 backup job (verifies S3 access and pins eduvia/db-backup:latest in K3s)..."
	$(SSH) $(SSH_OPTIONS) -i $(SSH_KEY) ubuntu@$(VM_IP) "export KUBECONFIG=/home/ubuntu/.kube/config && kubectl delete job initial-backup --ignore-not-found && kubectl create job --from=cronjob/mysql-s3-backup initial-backup && kubectl wait --for=condition=complete job/initial-backup --timeout=180s && kubectl logs job/initial-backup"
	$(RUN_MAKE) prune-runtime-images
	@echo "=> Environment is up and running!"

build-image:
	@echo "=> Building commit-tagged Eduvia Backend Docker image and importing into K3s..."
	$(SSH) $(SSH_OPTIONS) -i $(SSH_KEY) ubuntu@$(VM_IP) "if [ ! -d 'eduvia' ]; then git clone https://github.com/OlamidotunIY/eduvia-backend.git eduvia; fi && cd eduvia && git fetch origin $(DEPLOY_BRANCH) && git checkout $(DEPLOY_BRANCH) && git pull --ff-only origin $(DEPLOY_BRANCH) && IMAGE=eduvia/app:$$(git rev-parse --short HEAD) && sudo docker build -t $$IMAGE . && sudo docker save $$IMAGE | sudo k3s ctr images import - && echo $$IMAGE | sudo tee /tmp/eduvia-image >/dev/null && echo \"Built $$IMAGE\""

build-backup-image:
	@echo "=> Building eduvia/db-backup:latest image and importing into K3s..."
	$(SSH) $(SSH_OPTIONS) -i $(SSH_KEY) ubuntu@$(VM_IP) "cd eduvia/infrastructure/k8s/aws/backup-image && sudo docker build -t eduvia/db-backup:latest . && sudo docker save eduvia/db-backup:latest | sudo k3s ctr images import -"

prune-runtime-images:
	@echo "=> Pruning unused Docker build cache and K3s images..."
	$(SSH) $(SSH_OPTIONS) -i $(SSH_KEY) ubuntu@$(VM_IP) "sudo docker builder prune -af && sudo docker image prune -af && sudo k3s crictl rmi --prune"

# 3. Verify S3 backup FIRST (abort if backup fails!), then stop EC2 ($0/hr compute, disk preserved)
stop:
	@echo "=> Running mandatory verified MySQL -> S3 backup before stopping..."
	$(RUN_MAKE) backup-db
ifeq ($(SNAPSHOT_ON_STOP),true)
	$(RUN_MAKE) snapshot-ebs
endif
ifeq ($(OS),Windows_NT)
	$(AWS_OPS) stop
else
	aws ec2 stop-instances --instance-ids $(INSTANCE_ID) --region $(AWS_REGION) && aws ec2 wait instance-stopped --instance-ids $(INSTANCE_ID) --region $(AWS_REGION)
endif

# Trigger an immediate verified backup to S3 using the cluster CronJob
backup-db:
	$(call require_vm_ip)
	@echo "=> Triggering verified MySQL -> S3 backup job..."
	$(SSH) $(SSH_OPTIONS) -i $(SSH_KEY) ubuntu@$(VM_IP) "export KUBECONFIG=/home/ubuntu/.kube/config && kubectl delete job manual-backup --ignore-not-found && kubectl create job --from=cronjob/mysql-s3-backup manual-backup && kubectl wait --for=condition=complete job/manual-backup --timeout=180s && kubectl logs job/manual-backup && kubectl delete job manual-backup --ignore-not-found"

# Restore MySQL directly from S3 (override RESTORE_KEY=history/eduvia-YYYYMMDD-HHMMSS.sql.gz if needed)
restore-db:
	$(call require_vm_ip)
	@echo "=> Restoring MySQL from s3://.../$(RESTORE_KEY)..."
	$(SSH) $(SSH_OPTIONS) -i $(SSH_KEY) ubuntu@$(VM_IP) "export KUBECONFIG=/home/ubuntu/.kube/config && . /etc/eduvia/aws.env && kubectl delete pod manual-restore --ignore-not-found && kubectl run manual-restore --rm --attach --restart=Never --image=eduvia/db-backup:latest --image-pull-policy=IfNotPresent --env=BACKUP_BUCKET=$$BACKUP_BUCKET --env=AWS_REGION=$$AWS_REGION --env=RESTORE_KEY=$(RESTORE_KEY) --env=RESTORE_IF_EMPTY_ONLY=false --command -- /usr/local/bin/restore-mysql.sh"

# Reset pre-launch MySQL database cleanly (drops tables, clears stale S3 backup, applies single 0_init migration, re-seeds)
reset-db:
	$(call require_vm_ip)
	@echo "=> Pausing auto-shutdown during database reset on $(VM_IP)..."
	$(SSH) $(SSH_OPTIONS) -i $(SSH_KEY) ubuntu@$(VM_IP) "touch /tmp/eduvia-no-autoshutdown"
	@echo "=> Dropping and recreating MySQL database 'eduvia' on $(VM_IP)..."
	$(SSH) $(SSH_OPTIONS) -i $(SSH_KEY) ubuntu@$(VM_IP) "export KUBECONFIG=/home/ubuntu/.kube/config && POD=$$(kubectl get pod -l app=mysql -o jsonpath='{.items[0].metadata.name}') && kubectl exec $$POD -- mysql -uroot -proot -e 'DROP DATABASE IF EXISTS eduvia; CREATE DATABASE eduvia CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;'"
	@echo "=> Clearing stale S3 database backups so auto-restore does not replay old schemas..."
	$(SSH) $(SSH_OPTIONS) -i $(SSH_KEY) ubuntu@$(VM_IP) "export KUBECONFIG=/home/ubuntu/.kube/config && . /etc/eduvia/aws.env && kubectl delete pod clear-s3-backups --ignore-not-found && kubectl run clear-s3-backups --rm --attach --restart=Never --image=eduvia/db-backup:latest --image-pull-policy=IfNotPresent --env=BACKUP_BUCKET=$$BACKUP_BUCKET --env=AWS_REGION=$$AWS_REGION --command -- sh -c 'aws s3 rm s3://'\"$$BACKUP_BUCKET\"'/latest.sql.gz --region '\"$$AWS_REGION\"' || true; aws s3 rm s3://'\"$$BACKUP_BUCKET\"'/history --recursive --region '\"$$AWS_REGION\"' || true'"
	@echo "=> Rolling out eduvia-app to apply clean Prisma schema from 0_init..."
	$(SSH) $(SSH_OPTIONS) -i $(SSH_KEY) ubuntu@$(VM_IP) "export KUBECONFIG=/home/ubuntu/.kube/config && kubectl rollout restart deployment/eduvia-app && kubectl rollout status deployment/eduvia-app --timeout=180s"
	$(RUN_MAKE) seed
	@echo "=> Taking fresh baseline S3 backup..."
	$(RUN_MAKE) backup-db
	@echo "=> Resuming normal auto-shutdown timer..."
	-$(SSH) $(SSH_OPTIONS) -i $(SSH_KEY) ubuntu@$(VM_IP) "rm -f /tmp/eduvia-no-autoshutdown"
	@echo "=> Database reset, migrated, seeded, and backed up cleanly!"

# Create an EBS snapshot of the 40 GB disk (keeps 3 latest snapshots)
snapshot-ebs:
ifeq ($(OS),Windows_NT)
	$(AWS_OPS) snapshot
else
	@echo "=> Use Windows make or aws ec2 create-snapshot."
endif

# Sync Cloudflare DNS A records to current EC2 public IP
sync-dns:
ifeq ($(OS),Windows_NT)
	$(AWS_OPS) sync-dns
else
	$(SSH) $(SSH_OPTIONS) -i $(SSH_KEY) ubuntu@$(VM_IP) "sudo /usr/local/bin/eduvia-update-cloudflare-dns.sh"
endif

# Upload Cloudflare credentials so the EC2 node auto-updates DNS on every boot
configure-cloudflare:
	$(if $(wildcard $(CLOUDFLARE_ENV)),,$(error Missing $(CLOUDFLARE_ENV). Copy infrastructure/tls/cloudflare.env.example first.))
	$(SCP) -O $(SSH_OPTIONS) -i $(SSH_KEY) $(CLOUDFLARE_ENV) ubuntu@$(VM_IP):/tmp/cloudflare.env
	$(SSH) $(SSH_OPTIONS) -i $(SSH_KEY) ubuntu@$(VM_IP) "sudo mkdir -p /etc/eduvia && sudo tr -d '\r' < /tmp/cloudflare.env | sudo tee /etc/eduvia/cloudflare.env >/dev/null && sudo rm -f /tmp/cloudflare.env && sudo chmod 600 /etc/eduvia/cloudflare.env && sudo /usr/local/bin/eduvia-update-cloudflare-dns.sh"

configure-tls:
	$(SCP) -O $(SSH_OPTIONS) -i $(SSH_KEY) $(TLS_CERT) ubuntu@$(VM_IP):/tmp/api.eduvia.name.ng.pem
	$(SCP) -O $(SSH_OPTIONS) -i $(SSH_KEY) $(TLS_KEY) ubuntu@$(VM_IP):/tmp/api.eduvia.name.ng.key
	$(SSH) $(SSH_OPTIONS) -i $(SSH_KEY) ubuntu@$(VM_IP) "export KUBECONFIG=/home/ubuntu/.kube/config && kubectl create secret tls eduvia-api-tls --cert=/tmp/api.eduvia.name.ng.pem --key=/tmp/api.eduvia.name.ng.key --dry-run=client -o yaml | kubectl apply -f - && rm -f /tmp/api.eduvia.name.ng.pem /tmp/api.eduvia.name.ng.key"

define tail_app_logs
	$(call require_vm_ip)
	$(SSH) $(SSH_OPTIONS) -t -i $(SSH_KEY) ubuntu@$(VM_IP) "export KUBECONFIG=/home/ubuntu/.kube/config && POD=$$(kubectl get pods -l app=$(1) --sort-by=.metadata.creationTimestamp -o name | tail -n 1) && if [ -z \"$$POD\" ]; then echo 'No pod found for app=$(1).'; exit 1; fi && echo \"Following $$POD ($(1))\" && kubectl logs \"$$POD\" -c $(1) --prefix=true --tail=$(LOG_TAIL) --follow"
endef

define require_vm_ip
	$(if $(strip $(VM_IP)),,$(error EC2 instance has no active public IP (it is stopped or not provisioned). Run 'make start' first))
endef

status:
ifeq ($(OS),Windows_NT)
	@$(AWS_OPS) status
else
	@aws ec2 describe-instances --instance-ids $(INSTANCE_ID) --region $(AWS_REGION) --query "Reservations[0].Instances[0].{InstanceId:InstanceId,State:State.Name,PublicIp:PublicIpAddress}" --output table
endif
ifneq ($(strip $(VM_IP)),)
	@$(RUN_MAKE) auto-shutdown-status
	@$(RUN_MAKE) pods
endif

state:
ifeq ($(OS),Windows_NT)
	@$(AWS_OPS) state
else
	@aws ec2 describe-instances --instance-ids $(INSTANCE_ID) --region $(AWS_REGION) --query "Reservations[0].Instances[0].State.Name" --output text
endif

ip:
ifeq ($(OS),Windows_NT)
	@$(AWS_OPS) ip
else
	@echo "$(VM_IP)"
endif

pods:
	$(call require_vm_ip)
	$(SSH) $(SSH_OPTIONS) -i $(SSH_KEY) ubuntu@$(VM_IP) "export KUBECONFIG=/home/ubuntu/.kube/config && kubectl get pods,cronjobs,jobs -o wide"

ssh:
	$(call require_vm_ip)
	@echo "=> Connecting to EC2 $(VM_IP)..."
	$(SSH) -i $(SSH_KEY) -o StrictHostKeyChecking=no ubuntu@$(VM_IP)

mysql-tunnel:
	$(if $(strip $(MYSQL_SERVICE_IP)),,$(error Unable to resolve the Kubernetes MySQL service IP))
	@echo "=> Forwarding local port $(MYSQL_TUNNEL_PORT) to $(MYSQL_SERVICE):$(MYSQL_SERVICE_PORT)..."
	$(SSH) $(SSH_OPTIONS) -o ExitOnForwardFailure=yes -N -i $(SSH_KEY) -L $(MYSQL_TUNNEL_PORT):$(MYSQL_SERVICE_IP):$(MYSQL_SERVICE_PORT) ubuntu@$(VM_IP)

seed:
ifeq ($(OS),Windows_NT)
	powershell -NoProfile -ExecutionPolicy Bypass -File infrastructure/scripts/seed-aws.ps1 -TfDir $(TF_DIR) -EnvFile $(DEPLOY_ENV_FILE) -TunnelPort $(MYSQL_TUNNEL_PORT)
else
	@echo "=> Use seed-aws.ps1 on Windows or open an SSH tunnel on port $(MYSQL_TUNNEL_PORT) and run DEPLOYED_DATABASE_TUNNEL=true pnpm run seed"
endif

logs:
	$(call tail_app_logs,eduvia-app)

logs-migrate:
	$(call require_vm_ip)
	$(SSH) $(SSH_OPTIONS) -i $(SSH_KEY) ubuntu@$(VM_IP) "export KUBECONFIG=/home/ubuntu/.kube/config && POD=$$(kubectl get pods -l app=eduvia-app --sort-by=.metadata.creationTimestamp -o name | tail -n 1) && if [ -z \"$$POD\" ]; then echo 'No pod found for app=eduvia-app.'; exit 1; fi && echo \"Showing prisma-migrate logs for $$POD\" && kubectl logs \"$$POD\" -c prisma-migrate --tail=$(LOG_TAIL)"

logs-ai:
	$(call tail_app_logs,eduvia-ai)

logs-mysql:
	$(call tail_app_logs,mysql)

logs-redis:
	$(call tail_app_logs,redis)

logs-elasticsearch:
	$(call tail_app_logs,elasticsearch)

logs-es: logs-elasticsearch

logs-prometheus:
	$(call tail_app_logs,prometheus)

logs-tempo:
	$(call tail_app_logs,tempo)

logs-grafana:
	$(call tail_app_logs,grafana)

logs-cron:
	$(call require_vm_ip)
	$(SSH) $(SSH_OPTIONS) -t -i $(SSH_KEY) ubuntu@$(VM_IP) "export KUBECONFIG=/home/ubuntu/.kube/config && kubectl get cronjob mysql-s3-backup && kubectl get jobs --sort-by=.metadata.creationTimestamp && POD=$$(kubectl get pods --sort-by=.metadata.creationTimestamp -o name | grep '^pod/mysql-s3-backup-' | tail -n 1) && if [ -z \"$$POD\" ]; then echo 'No mysql-s3-backup job pod found yet.'; exit 1; fi && echo \"Showing logs for $$POD\" && kubectl logs \"$$POD\" --tail=$(LOG_TAIL) --follow"

logs-backup: logs-cron

keepalive:
	$(call require_vm_ip)
	@echo "=> Disabling auto-shutdown for current boot session..."
	$(SSH) $(SSH_OPTIONS) -i $(SSH_KEY) ubuntu@$(VM_IP) "touch /tmp/eduvia-no-autoshutdown && echo 'Auto-shutdown paused until next reboot/stop.'"

auto-shutdown-status:
	$(call require_vm_ip)
	@$(SSH) $(SSH_OPTIONS) -i $(SSH_KEY) ubuntu@$(VM_IP) "UP=$$(awk '{print int($$1/60)}' /proc/uptime); . /etc/eduvia/autoshutdown.conf 2>/dev/null || true; LIMIT=$${AUTO_SHUTDOWN_MINUTES:-360}; if [ -f /tmp/eduvia-no-autoshutdown ]; then echo \"Auto-shutdown: PAUSED for this session (uptime $${UP}m)\"; else echo \"Auto-shutdown: $${UP}m / $${LIMIT}m elapsed\"; fi"

# Sync gitignored secrets (.env, .env.production, tfvars, TLS, Firebase) to/from AWS SSM Parameter Store
push-secrets:
	$(SECRETS_SYNC) push

pull-secrets:
	$(SECRETS_SYNC) pull

list-secrets:
	$(SECRETS_SYNC) list

# Destructive teardown (only run if you want to permanently remove EC2, VPC, and EBS)
destroy-all:
	@echo "=> Running mandatory S3 backup before destroying infrastructure..."
	-$(RUN_MAKE) backup-db
	cd $(TF_DIR) && terraform destroy
