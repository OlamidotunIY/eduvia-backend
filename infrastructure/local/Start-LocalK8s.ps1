param(
    [string]$BackendEnvFile = ".env"
)

$ErrorActionPreference = "Stop"

Write-Host "=> Checking Docker Desktop Kubernetes context..." -ForegroundColor Cyan
kubectl config use-context docker-desktop | Out-Null

if (-not (Test-Path $BackendEnvFile)) {
    throw "Missing backend env file: $BackendEnvFile"
}

Write-Host "=> Building Eduvia Backend Docker image (eduvia/app:latest)..." -ForegroundColor Cyan
docker build -t eduvia/app:latest .
if ($LASTEXITCODE -ne 0) {
    throw "Docker build failed for eduvia/app:latest."
}

Write-Host "=> Creating/updating eduvia-secrets and firebase-secrets..." -ForegroundColor Cyan
kubectl create secret generic eduvia-secrets --from-env-file=$BackendEnvFile --dry-run=client -o yaml | kubectl apply -f -

$firebaseJson = Get-ChildItem -Path "infrastructure\Firebase\*.json" -ErrorAction SilentlyContinue | Select-Object -First 1
kubectl delete secret firebase-secrets --ignore-not-found | Out-Null
if ($firebaseJson) {
    kubectl create secret generic firebase-secrets --from-file=$($firebaseJson.FullName)
} else {
    kubectl create secret generic firebase-secrets --from-literal=placeholder=true
}

Write-Host "=> Applying local Kubernetes manifests (MySQL, Redis, Elasticsearch, Eduvia App)..." -ForegroundColor Cyan
kubectl apply -k infrastructure\k8s\local
kubectl rollout restart deployment/eduvia-app

Write-Host "=> Waiting for deployments to become ready..." -ForegroundColor Cyan
kubectl rollout status deployment/mysql --timeout=180s
kubectl rollout status deployment/redis --timeout=120s
kubectl rollout status deployment/elasticsearch --timeout=240s
kubectl rollout status deployment/eduvia-app --timeout=180s

Write-Host "=> Backend pods are ready! Service eduvia-app is exposed via LoadBalancer on port 3000." -ForegroundColor Green
Write-Host "=> Use Caddy (infrastructure/local/Caddyfile) + Enable-LocalDomains.ps1 to access https://api.eduvia.name.ng" -ForegroundColor Green
