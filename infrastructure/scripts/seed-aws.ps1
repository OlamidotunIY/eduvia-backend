param(
    [string]$TfDir = "infrastructure/terraform",
    [string]$EnvFile = ".env.production",
    [int]$TunnelPort = 3307
)

$ErrorActionPreference = "Stop"

$opsScript = Join-Path $PSScriptRoot "aws-ops.ps1"
$ip = (& powershell -NoProfile -ExecutionPolicy Bypass -File $opsScript ip -TfDir $TfDir 2>$null).Trim()
if (-not $ip) {
    Write-Error "EC2 instance is not running or has no public IP. Run 'make start' first."
    exit 1
}

$sshKey = Join-Path $env:USERPROFILE ".ssh\id_rsa_aws"
if (-not (Test-Path $sshKey)) {
    $sshKey = Join-Path $env:USERPROFILE ".ssh\id_rsa_azure"
}
$sshExe = "C:\Windows\sysnative\OpenSSH\ssh.exe"
if (-not (Test-Path $sshExe)) {
    $sshExe = "ssh"
}

$sshOpts = @(
    "-o", "BatchMode=yes",
    "-o", "ConnectTimeout=15",
    "-o", "ServerAliveInterval=15",
    "-o", "ServerAliveCountMax=2",
    "-o", "StrictHostKeyChecking=no",
    "-i", $sshKey
)

Write-Host "=> Resolving MySQL ClusterIP on $ip..."
$mysqlIp = ""
$createdKeepalive = $false
$prevEap = $ErrorActionPreference
$ErrorActionPreference = "Continue"
try {
    for ($attempt = 1; $attempt -le 6; $attempt++) {
        $resolved = (& $sshExe @sshOpts "ubuntu@$ip" "if [ ! -f /tmp/eduvia-no-autoshutdown ]; then touch /tmp/eduvia-no-autoshutdown && echo __KA_CREATED__; fi; sudo k3s kubectl get svc mysql -o jsonpath='{.spec.clusterIP}'" 2>&1)
        if ($LASTEXITCODE -eq 0) {
            $text = ($resolved | Out-String)
            if ($text -match '__KA_CREATED__') {
                $createdKeepalive = $true
            }
            if ($text -match '(\d{1,3}(?:\.\d{1,3}){3})') {
                $mysqlIp = $Matches[1]
                break
            }
        }
        if ($attempt -lt 6) {
            Write-Host "   SSH/K3s not ready yet (attempt $attempt/6). Retrying in 5s..."
            Start-Sleep -Seconds 5
        }
    }
} finally {
    $ErrorActionPreference = $prevEap
}
if (-not $mysqlIp) {
    Write-Error "Could not resolve Kubernetes MySQL service IP on $ip. Ensure EC2 is running ('make start') and SSH is reachable."
    exit 1
}

if (Test-Path $EnvFile) {
    $envMap = @{}
    Get-Content $EnvFile | ForEach-Object {
        $line = $_.Trim()
        if ($line -and -not $line.StartsWith("#") -and $line.Contains("=")) {
            $parts = $line.Split("=", 2)
            $key = $parts[0].Trim()
            $val = $parts[1].Trim().Trim('"').Trim("'")
            $envMap[$key] = $val
        }
    }
} else {
    $envMap = @{}
}

# Match the in-cluster K3s MySQL credentials configured in mysql-deployment.yaml
# and eduvia-app-deployment.yaml, forwarded through the local SSH tunnel.
$tunnelDbUrl = "mysql://eduvia:eduvia@127.0.0.1:${TunnelPort}/eduvia?serverTimezone=UTC&useSSL=false&allowPublicKeyRetrieval=true"

Write-Host "=> Opening SSH MySQL tunnel 127.0.0.1:$TunnelPort -> ${mysqlIp}:3306..."
$tunnelArgs = $sshOpts + @("-o", "ExitOnForwardFailure=yes", "-N", "-L", "${TunnelPort}:${mysqlIp}:3306", "ubuntu@$ip")
$tunnelProc = Start-Process -FilePath $sshExe -ArgumentList $tunnelArgs -NoNewWindow -PassThru

try {
    $ready = $false
    for ($i = 0; $i -lt 30; $i++) {
        if ($tunnelProc.HasExited) {
            throw "SSH tunnel exited unexpectedly with code $($tunnelProc.ExitCode)."
        }
        $tcp = New-Object System.Net.Sockets.TcpClient
        try {
            $iar = $tcp.BeginConnect("127.0.0.1", $TunnelPort, $null, $null)
            if ($iar.AsyncWaitHandle.WaitOne(300, $false) -and $tcp.Connected) {
                $ready = $true
                break
            }
        } catch {
        } finally {
            $tcp.Close()
        }
        Start-Sleep -Milliseconds 300
    }
    if (-not $ready) {
        throw "Timed out waiting for local tunnel port $TunnelPort."
    }

    $env:DATABASE_URL = $tunnelDbUrl
    $env:DEPLOYED_DATABASE_TUNNEL = "true"
    if ($envMap["PLATFORM_ADMIN_EMAIL"]) { $env:PLATFORM_ADMIN_EMAIL = $envMap["PLATFORM_ADMIN_EMAIL"] }
    if ($envMap["PLATFORM_ADMIN_PASSWORD"]) { $env:PLATFORM_ADMIN_PASSWORD = $envMap["PLATFORM_ADMIN_PASSWORD"] }
    if ($envMap["STRIPE_SECRET_KEY"]) { $env:STRIPE_SECRET_KEY = $envMap["STRIPE_SECRET_KEY"] }

    $requiredSeeds = @(
        @("seed:platform-catalog", "Platform subjects & marketplace categories"),
        @("seed:curriculum-tree", "Official curriculum jurisdictions & trees"),
        @("seed:curriculum-regional", "Regional curricula (CA-ON K-9, NG-BEC, NG-SSS, GB-NC)"),
        @("seed:platform-admin", "Platform super admin account")
    )

    foreach ($item in $requiredSeeds) {
        $scriptName = $item[0]
        $label = $item[1]
        Write-Host "=> Running $scriptName ($label)..."
        & pnpm run $scriptName
        if ($LASTEXITCODE -ne 0) {
            throw "Seed script '$scriptName' failed with exit code $LASTEXITCODE."
        }
    }

    Write-Host "=> Running seed:mfm2p-trig (MFM2P Trigonometry question bank)..."
    & pnpm run seed:mfm2p-trig
    if ($LASTEXITCODE -ne 0) {
        Write-Warning "seed:mfm2p-trig skipped/failed (if 'board_payload' is unknown, merge 'dev' into 'main' and run 'make deploy-stack' first)."
    }

    Write-Host "=> Running seed:question-bank (Platform multi-subject Question Bank)..."
    & pnpm run seed:question-bank
    if ($LASTEXITCODE -ne 0) {
        throw "Seed script 'seed:question-bank' failed with exit code $LASTEXITCODE."
    }

    if ($env:STRIPE_SECRET_KEY) {
        Write-Host "=> Syncing Stripe platform plans (scripts/sync-platform-plans.ts)..."
        & pnpm exec tsx scripts/sync-platform-plans.ts
        if ($LASTEXITCODE -ne 0) {
            throw "sync-platform-plans.ts failed with exit code $LASTEXITCODE."
        }
    } else {
        Write-Host "=> STRIPE_SECRET_KEY not set in $EnvFile; skipping sync-platform-plans.ts."
    }

    Write-Host "=> All AWS database seeds completed cleanly!"
} finally {
    if ($tunnelProc -and -not $tunnelProc.HasExited) {
        Stop-Process -Id $tunnelProc.Id -Force -ErrorAction SilentlyContinue
    }
    if ($createdKeepalive) {
        $prevEap2 = $ErrorActionPreference
        $ErrorActionPreference = "Continue"
        try {
            & $sshExe @sshOpts "ubuntu@$ip" "rm -f /tmp/eduvia-no-autoshutdown" 2>$null | Out-Null
        } finally {
            $ErrorActionPreference = $prevEap2
        }
    }
}
