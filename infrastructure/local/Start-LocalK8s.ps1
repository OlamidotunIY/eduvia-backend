param(
    [string]$BackendEnvFile = ".env",
    [string]$AiRepoPath = "..\eduvia-ai",
    [string]$AiEnvFile = "..\eduvia-ai\.env"
)

$ErrorActionPreference = "Stop"

Write-Host "=> Checking Docker Desktop Kubernetes context..." -ForegroundColor Cyan
kubectl config use-context docker-desktop | Out-Null

if (-not (Test-Path $BackendEnvFile)) {
    throw "Missing backend env file: $BackendEnvFile"
}
if (-not (Test-Path $AiEnvFile)) {
    throw "Missing eduvia-ai env file: $AiEnvFile (copy .env.example to .env first)"
}

Write-Host "=> Building local production Docker images (eduvia/app:latest & eduvia/ai:latest)..." -ForegroundColor Cyan
docker build -t eduvia/app:latest .
docker build -t eduvia/ai:latest $AiRepoPath

Write-Host "=> Creating/updating Kubernetes Secrets..." -ForegroundColor Cyan
kubectl create secret generic eduvia-secrets --from-env-file=$BackendEnvFile --dry-run=client -o yaml | kubectl apply -f -
kubectl create secret generic eduvia-ai-secrets --from-env-file=$AiEnvFile --dry-run=client -o yaml | kubectl apply -f -

$firebaseJson = Get-ChildItem -Path "infrastructure\Firebase\*.json" -ErrorAction SilentlyContinue | Select-Object -First 1
kubectl delete secret firebase-secrets --ignore-not-found | Out-Null
if ($firebaseJson) {
    kubectl create secret generic firebase-secrets --from-file=$($firebaseJson.FullName)
} else {
    kubectl create secret generic firebase-secrets --from-literal=placeholder=true
}

Write-Host "=> Applying Kubernetes manifests (MySQL, Redis, Elasticsearch, Eduvia AI, Eduvia App)..." -ForegroundColor Cyan
kubectl apply -k infrastructure\k8s\base

Write-Host "=> Waiting for deployments to become ready..." -ForegroundColor Cyan
kubectl rollout status deployment/mysql --timeout=180s
kubectl rollout status deployment/redis --timeout=120s
kubectl rollout status deployment/elasticsearch --timeout=240s
kubectl rollout status deployment/eduvia-ai --timeout=180s
kubectl rollout status deployment/eduvia-app --timeout=180s

Write-Host "=> All pods are ready! Forwarding svc/eduvia-app on http://127.0.0.1:3000 (Ctrl+C to stop)..." -ForegroundColor Green
kubectl port-forward svc/eduvia-app 3000:3000
