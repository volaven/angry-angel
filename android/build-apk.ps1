[CmdletBinding()]
param(
    [switch]$UseExistingDist,
    [switch]$Offline
)
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
if (-not $env:JAVA_HOME -and (Test-Path "$env:ProgramFiles/Android/Android Studio/jbr/bin/java.exe")) {
    $env:JAVA_HOME = "$env:ProgramFiles/Android/Android Studio/jbr"
}
if (-not $env:ANDROID_HOME) {
    $env:ANDROID_HOME = if ($env:ANDROID_SDK_ROOT) { $env:ANDROID_SDK_ROOT } else { "$env:LOCALAPPDATA/Android/Sdk" }
}
$signer = Join-Path $env:ANDROID_HOME 'build-tools/36.0.0/apksigner.bat'
if (-not (Test-Path -LiteralPath $signer)) { throw 'Install Android SDK Build Tools 36.0.0.' }
Push-Location $projectRoot
try {
    if (-not $UseExistingDist) {
        & npm.cmd run build
        if ($LASTEXITCODE) { throw 'Web build failed.' }
    }
    $arguments = @('-p', 'android', '--console=plain', ':app:assembleDebug')
    if ($Offline) { $arguments += '--offline' }
    & "$PSScriptRoot/gradlew.bat" @arguments
    if ($LASTEXITCODE) { throw 'Android build failed.' }

    $apkPath = Join-Path $PSScriptRoot 'app/build/outputs/apk/debug/app-debug.apk'
    & $signer verify --verbose $apkPath
    if ($LASTEXITCODE) { throw 'APK signature verification failed.' }

    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $zip = [System.IO.Compression.ZipFile]::OpenRead($apkPath)
    $dist = (Resolve-Path -LiteralPath 'dist').Path
    $sha256 = [System.Security.Cryptography.SHA256]::Create()
    try {
        $count = 0
        foreach ($file in Get-ChildItem -LiteralPath $dist -Recurse -File) {
            $relative = $file.FullName.Substring($dist.Length + 1).Replace('\', '/')
            if ($relative -eq 'sw.js' -or $relative -eq 'voice-review.html' -or $relative -like 'audio/*' -or $relative -like '*.map') { continue }
            $entry = $zip.GetEntry("assets/$relative")
            if (-not $entry) { throw "Missing APK asset: $relative" }
            $stream = $entry.Open()
            try {
                $hash = [BitConverter]::ToString($sha256.ComputeHash($stream)).Replace('-', '')
            } finally { $stream.Dispose() }
            if ($hash -ne (Get-FileHash -Algorithm SHA256 -LiteralPath $file.FullName).Hash) {
                throw "APK asset mismatch: $relative"
            }
            $count++
        }
        if ($count -ne @($zip.Entries | Where-Object { $_.FullName.StartsWith('assets/') }).Count) {
            throw 'Unexpected asset in the APK.'
        }
        Write-Output "Verified $count packaged web files."
    } finally {
        $zip.Dispose()
        $sha256.Dispose()
    }
    Get-FileHash -Algorithm SHA256 -LiteralPath $apkPath | Format-List
} finally { Pop-Location }
