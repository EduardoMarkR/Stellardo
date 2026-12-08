param(
    [Parameter(Mandatory = $true)][string]$CloudProject,
    [Parameter(Mandatory = $true)][string]$GatewayKeyFile,
    [string]$ToolCache = '',
    [string]$SigningDirectory = '',
    [string]$GradleExecutable = '',
    [string]$GradleCache = '',
    [string]$Architectures = ''
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
if (!$ToolCache) { $ToolCache = Join-Path $root '.stellardo-tools/android-downloads' }
if (!$SigningDirectory) { $SigningDirectory = Join-Path $root '.stellardo-tools/android-signing' }
$ToolCache = (Resolve-Path -LiteralPath $ToolCache).Path
$SigningDirectory = (Resolve-Path -LiteralPath $SigningDirectory).Path
$keyFile = (Resolve-Path -LiteralPath (Join-Path $SigningDirectory 'stellardo.p12')).Path
$passwordFile = (Resolve-Path -LiteralPath (Join-Path $SigningDirectory 'password.txt')).Path
$gateway = (Resolve-Path -LiteralPath $GatewayKeyFile).Path

function Run([string]$Program, [string[]]$Arguments) {
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "Falha em $(Split-Path -Leaf $Program) (código $LASTEXITCODE)."
    }
}

$java = Get-ChildItem -LiteralPath (Join-Path $ToolCache 'jdk') -Recurse -Filter java.exe -File | Select-Object -First 1
if (!$java) { throw 'OpenJDK indisponível no cache de ferramentas.' }
$sdk = Join-Path $ToolCache 'sdk'
$signer = Join-Path $sdk 'build-tools/36.0.0/lib/apksigner.jar'
$zipalign = Join-Path $sdk 'build-tools/36.0.0/zipalign.exe'
$nativePath = Join-Path $PSScriptRoot 'android'
$outputDir = Join-Path $root 'android/dist'
if (!$GradleExecutable) { $GradleExecutable = Join-Path $nativePath 'gradlew.bat' }
if (!$GradleCache) { $GradleCache = Join-Path $root '.stellardo-tools/expo-gradle' }

$variables = @{
    JAVA_HOME = $java.Directory.Parent.FullName
    ANDROID_HOME = $sdk
    GRADLE_USER_HOME = $GradleCache
    STELLARDO_SUPABASE_PROJECT = $CloudProject
    STELLARDO_GATEWAY_KEY_FILE = $gateway
    EXPO_NO_TELEMETRY = '1'
    CI = '1'
    NODE_ENV = 'production'
}
$previous = @{}
foreach ($name in $variables.Keys) {
    $previous[$name] = [Environment]::GetEnvironmentVariable($name)
    [Environment]::SetEnvironmentVariable($name, $variables[$name])
}
$previous['STELLARDO_SIGNING_PASSWORD'] = $env:STELLARDO_SIGNING_PASSWORD
$stage = $null
Push-Location -LiteralPath $PSScriptRoot
try {
    Run 'npm.cmd' @('ci', '--no-audit', '--no-fund')
    Run 'npm.cmd' @('run', 'prebuild:android', '--', '--clean')
    $gradleArgs = @('-p', $nativePath, '--no-daemon', '--max-workers=4', '--console=plain', ':app:assembleRelease')
    if ($Architectures) { $gradleArgs += "-PreactNativeArchitectures=$Architectures" }
    Run $GradleExecutable $gradleArgs

    $unsigned = Join-Path $nativePath 'app/build/outputs/apk/release/app-release-unsigned.apk'
    $version = (Get-Content -LiteralPath (Join-Path $nativePath 'app/build/outputs/apk/release/output-metadata.json') -Raw |
        ConvertFrom-Json).elements[0].versionName
    $stage = New-Item -ItemType Directory -Path (Join-Path $outputDir ('.expo-' + [guid]::NewGuid().ToString('N'))) -Force
    $aligned = Join-Path $stage.FullName 'aligned.apk'
    $signed = Join-Path $stage.FullName 'signed.apk'
    Run $zipalign @('-P', '16', '-f', '4', $unsigned, $aligned)
    $env:STELLARDO_SIGNING_PASSWORD = [IO.File]::ReadAllText($passwordFile).Trim()
    Run $java.FullName @('-jar', $signer, 'sign', '--ks', $keyFile, '--ks-key-alias', 'stellardo',
        '--ks-pass', 'env:STELLARDO_SIGNING_PASSWORD', '--out', $signed, $aligned)
    Run $java.FullName @('-jar', $signer, 'verify', '--verbose', '--print-certs', $signed)
    $apk = Join-Path $outputDir "Stellardo-$version-Expo.apk"
    Move-Item -LiteralPath $signed -Destination $apk -Force
    Get-FileHash -LiteralPath $apk -Algorithm SHA256
} finally {
    Pop-Location
    foreach ($name in $previous.Keys) { [Environment]::SetEnvironmentVariable($name, $previous[$name]) }
    if ($stage) {
        Get-ChildItem -LiteralPath $stage.FullName -File | Remove-Item
        Remove-Item -LiteralPath $stage.FullName
    }
}
