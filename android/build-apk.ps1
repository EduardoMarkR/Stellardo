param(
    [Parameter(Mandatory = $true)][string]$CloudProject,
    [Parameter(Mandatory = $true)][string]$GatewayKeyFile,
    [string]$ToolCache = '',
    [string]$SigningDirectory = ''
)

$ErrorActionPreference = 'Stop'
$project = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
if (!$ToolCache) { $ToolCache = Join-Path $project '.stellardo-tools/android-downloads' }
if (!$SigningDirectory) { $SigningDirectory = Join-Path $project '.stellardo-tools/android-signing' }
if ($CloudProject -notmatch '^[a-z0-9]{20}$') {
    throw 'Informe a referência de 20 caracteres do projeto Supabase.'
}
$cloudOrigin = 'https://' + $CloudProject + '.supabase.co'
$gateway = [IO.File]::ReadAllText((Resolve-Path -LiteralPath $GatewayKeyFile).Path).Trim()
if ($gateway -notmatch '^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$') { throw 'Informe somente a chave pública anon em formato JWT.' }
$payload = $gateway.Split('.')[1].Replace('-', '+').Replace('_', '/')
$payload = $payload.PadRight([int]([Math]::Ceiling($payload.Length / 4.0) * 4), '=')
$claims = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($payload)) | ConvertFrom-Json
if ($claims.role -ne 'anon' -or $claims.ref -ne $CloudProject) { throw 'A chave precisa ser pública e pertencer ao projeto indicado.' }

function Find-Tool([string]$folder, [string]$name) {
    $match = Get-ChildItem -LiteralPath (Join-Path $ToolCache $folder) -Recurse -Filter $name -File | Select-Object -First 1
    if (!$match) { throw "Ferramenta ausente: $name em $folder" }
    return $match.FullName
}

function Invoke-BuildTool([string]$exe, [string[]]$arguments) {
    & $exe @arguments
    if ($LASTEXITCODE -ne 0) { throw "Falha na execução de $(Split-Path -Leaf $exe) (código $LASTEXITCODE)." }
}

$compile = Find-Tool 'jdk' 'javac.exe'
$java = Find-Tool 'jdk' 'java.exe'
$jar = Find-Tool 'jdk' 'jar.exe'
$keyTool = Find-Tool 'jdk' 'keytool.exe'
$aapt = Find-Tool 'build' 'aapt2.exe'
$zipAlign = Find-Tool 'build' 'zipalign.exe'
$dexTool = Find-Tool 'build' 'd8.jar'
$apkSigner = Find-Tool 'build' 'apksigner.jar'
$platform = Find-Tool 'platform' 'android.jar'

$working = (New-Item -ItemType Directory -Path (Join-Path $PSScriptRoot ('build/' + [guid]::NewGuid().ToString('N'))) -Force).FullName
$dist = (New-Item -ItemType Directory -Path (Join-Path $PSScriptRoot 'dist') -Force).FullName
$resources = (New-Item -ItemType Directory -Path (Join-Path $working 'res') -Force).FullName
$generated = (New-Item -ItemType Directory -Path (Join-Path $working 'generated') -Force).FullName
$classes = (New-Item -ItemType Directory -Path (Join-Path $working 'classes') -Force).FullName
$dex = (New-Item -ItemType Directory -Path (Join-Path $working 'dex') -Force).FullName
$web = (New-Item -ItemType Directory -Path (Join-Path $working 'bundle/assets/web/assets') -Force).Parent.FullName
$bundle = Join-Path $working 'bundle'
Copy-Item -Path (Join-Path $PSScriptRoot 'res/*') -Recurse -Destination $resources
$settings = '<resources><string name="cloud_origin" translatable="false">' + $cloudOrigin + '</string></resources>'
[IO.File]::WriteAllText((Join-Path $resources 'values/server.xml'), $settings, [Text.UTF8Encoding]::new($false))
$webFiles = @('index.html','style.css','wallet.css','app.js','cloud-client.js','wallet.js','wallet-tools.mjs','wallet-data.mjs','statement.mjs',
    'multiplayer.js','relationship.js','finance-coach.js','chores.js','household-tasks.mjs','recipes.mjs','cooking.js','fit-menu.mjs','fit.js')
foreach ($name in $webFiles) { Copy-Item -LiteralPath (Join-Path $project $name) -Destination $web }
foreach ($name in @('marca-coracao.png','marca-nome.png')) { Copy-Item -LiteralPath (Join-Path $project ('assets/' + $name)) -Destination (Join-Path $web 'assets') }
[IO.File]::WriteAllText((Join-Path $web 'cloud-config.js'), ('window.stellardoCloudUrl = "' + $cloudOrigin + '/functions/v1/stellardo"; window.stellardoCloudGateway = "' + $gateway + '";'), [Text.UTF8Encoding]::new($false))

Add-Type -AssemblyName System.Drawing
$logo = [Drawing.Image]::FromFile((Join-Path $project 'assets/marca-coracao.png'))
$canvas = [Drawing.Bitmap]::new(432, 432, [Drawing.Imaging.PixelFormat]::Format32bppArgb)
$graphics = [Drawing.Graphics]::FromImage($canvas)
try {
    $graphics.Clear([Drawing.Color]::Transparent)
    $graphics.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $factor = 432 / [Math]::Max($logo.Width, $logo.Height)
    $width = [int]($logo.Width * $factor)
    $height = [int]($logo.Height * $factor)
    $graphics.DrawImage($logo, [Drawing.Rectangle]::new([int]((432 - $width) / 2), [int]((432 - $height) / 2), $width, $height))
    foreach ($entry in @('drawable-nodpi/marca_stellardo.png', 'mipmap-nodpi/ic_launcher.png')) {
        $destination = Join-Path $resources $entry
        New-Item -ItemType Directory -Path (Split-Path -Parent $destination) -Force | Out-Null
        $canvas.Save($destination, [Drawing.Imaging.ImageFormat]::Png)
    }
} finally {
    $graphics.Dispose()
    $canvas.Dispose()
    $logo.Dispose()
}

$flat = Join-Path $working 'resources.zip'
$unsigned = Join-Path $working 'unsigned.apk'
$aligned = Join-Path $working 'aligned.apk'
Invoke-BuildTool $aapt @('compile', '--dir', $resources, '-o', $flat)
Invoke-BuildTool $aapt @('link', '-I', $platform, '--manifest', (Join-Path $PSScriptRoot 'AndroidManifest.xml'), '--java', $generated, '-o', $unsigned, $flat)
$sourceFiles = @((Get-ChildItem -Path (Join-Path $PSScriptRoot 'src'), $generated -Recurse -Filter '*.java' -File).FullName)
Invoke-BuildTool $compile (@('--release', '11', '-classpath', $platform, '-encoding', 'UTF-8', '-d', $classes) + $sourceFiles)
$classFiles = @((Get-ChildItem -LiteralPath $classes -Recurse -Filter '*.class' -File).FullName)
Invoke-BuildTool $java (@('-cp', $dexTool, 'com.android.tools.r8.D8', '--release', '--min-api', '29', '--lib', $platform, '--output', $dex) + $classFiles)
Invoke-BuildTool $jar @('uf', $unsigned, '-C', $dex, 'classes.dex', '-C', $bundle, 'assets')
Invoke-BuildTool $zipAlign @('-f', '-P', '16', '4', $unsigned, $aligned)

New-Item -ItemType Directory -Path $SigningDirectory -Force | Out-Null
$keyFile = Join-Path $SigningDirectory 'stellardo.p12'
$passwordFile = Join-Path $SigningDirectory 'password.txt'
if ((Test-Path -LiteralPath $keyFile) -and !(Test-Path -LiteralPath $passwordFile)) { throw 'A senha local da chave de assinatura está ausente.' }
if (!(Test-Path -LiteralPath $passwordFile)) {
    $seed = [byte[]]::new(32)
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($seed) } finally { $rng.Dispose() }
    [IO.File]::WriteAllText($passwordFile, [Convert]::ToBase64String($seed))
}
$env:STELLARDO_SIGNING_PASSWORD = [IO.File]::ReadAllText($passwordFile).Trim()
try {
    if (!(Test-Path -LiteralPath $keyFile)) {
        Invoke-BuildTool $keyTool @('-genkeypair', '-alias', 'stellardo', '-keyalg', 'RSA', '-keysize', '3072', '-validity', '9125', '-dname', 'CN=Stellardo', '-storetype', 'PKCS12', '-keystore', $keyFile, '-storepass:env', 'STELLARDO_SIGNING_PASSWORD')
    }
    $signed = Join-Path $working 'Stellardo-1.1.0.apk'
    Invoke-BuildTool $java @('-jar', $apkSigner, 'sign', '--ks', $keyFile, '--ks-key-alias', 'stellardo', '--ks-pass', 'env:STELLARDO_SIGNING_PASSWORD', '--out', $signed, $aligned)
    Invoke-BuildTool $java @('-jar', $apkSigner, 'verify', '--verbose', '--print-certs', $signed)
    Invoke-BuildTool $zipAlign @('-c', '-P', '16', '4', $signed)
    $output = Join-Path $dist 'Stellardo-1.1.0.apk'
    Copy-Item -LiteralPath $signed -Destination $output -Force
    Get-FileHash -LiteralPath $output -Algorithm SHA256
} finally {
    Remove-Item Env:STELLARDO_SIGNING_PASSWORD -ErrorAction SilentlyContinue
}
