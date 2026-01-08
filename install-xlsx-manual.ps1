# Manual installation script for xlsx package
Write-Host "Manual xlsx installation..." -ForegroundColor Cyan

$packageFile = "xlsx-0.18.5.tgz"
$extractDir = "xlsx-extracted"

if (-not (Test-Path $packageFile)) {
    Write-Host "Error: $packageFile not found!" -ForegroundColor Red
    exit 1
}

Write-Host "Extracting $packageFile..." -ForegroundColor Yellow
if (Test-Path $extractDir) {
    Remove-Item -Recurse -Force $extractDir
}
New-Item -ItemType Directory -Path $extractDir | Out-Null
tar -xzf $packageFile -C $extractDir

$packageDir = Get-ChildItem -Path $extractDir -Directory | Select-Object -First 1
if (-not $packageDir) {
    Write-Host "Error: Could not find package directory" -ForegroundColor Red
    exit 1
}

Write-Host "Copying to node_modules..." -ForegroundColor Yellow
if (-not (Test-Path "node_modules")) {
    New-Item -ItemType Directory -Path "node_modules" | Out-Null
}

$targetDir = "node_modules\xlsx"
if (Test-Path $targetDir) {
    Remove-Item -Recurse -Force $targetDir
}

Copy-Item -Path $packageDir.FullName -Destination $targetDir -Recurse
Remove-Item -Recurse -Force $extractDir

Write-Host "Done! Note: Dependencies still need to be installed." -ForegroundColor Green

# This bypasses npm's dependency resolution by directly extracting and copying files

Write-Host "Manual xlsx installation script" -ForegroundColor Cyan
Write-Host "================================" -ForegroundColor Cyan

$packageFile = "xlsx-0.18.5.tgz"
$extractDir = "xlsx-extracted"
$nodeModulesDir = "node_modules"

# Check if package file exists
if (-not (Test-Path $packageFile)) {
    Write-Host "Error: $packageFile not found!" -ForegroundColor Red
    exit 1
}

Write-Host "`nStep 1: Extracting $packageFile..." -ForegroundColor Yellow

# Create extraction directory
if (Test-Path $extractDir) {
    Remove-Item -Recurse -Force $extractDir
}
New-Item -ItemType Directory -Path $extractDir | Out-Null

# Extract using tar (built into Windows 10+)
try {
    tar -xzf $packageFile -C $extractDir
    Write-Host "Extraction successful!" -ForegroundColor Green
} catch {
    Write-Host "Error extracting: $_" -ForegroundColor Red
    exit 1
}

# Find the package directory (usually package/ or xlsx-0.18.5/)
$packageDir = Get-ChildItem -Path $extractDir -Directory | Select-Object -First 1
if (-not $packageDir) {
    Write-Host "Error: Could not find package directory in extracted files" -ForegroundColor Red
    exit 1
}

Write-Host "`nStep 2: Creating node_modules directory..." -ForegroundColor Yellow
if (-not (Test-Path $nodeModulesDir)) {
    New-Item -ItemType Directory -Path $nodeModulesDir | Out-Null
}

Write-Host "`nStep 3: Copying xlsx package to node_modules..." -ForegroundColor Yellow
$targetDir = Join-Path $nodeModulesDir "xlsx"
if (Test-Path $targetDir) {
    Write-Host "Removing existing xlsx directory..." -ForegroundColor Yellow
    Remove-Item -Recurse -Force $targetDir
}

Copy-Item -Path $packageDir.FullName -Destination $targetDir -Recurse
Write-Host "Package copied successfully!" -ForegroundColor Green

Write-Host "`nStep 4: Installing dependencies manually..." -ForegroundColor Yellow
Write-Host "Note: This script installs xlsx but dependencies may still be needed." -ForegroundColor Yellow
Write-Host "Dependencies required: adler-32, cfb, codepage, crc-32, ssf, wmf, word" -ForegroundColor Yellow

# Try to install dependencies if they're in the package
$packageJsonPath = Join-Path $targetDir "package.json"
if (Test-Path $packageJsonPath) {
    $packageJson = Get-Content $packageJsonPath | ConvertFrom-Json
    Write-Host "`nPackage dependencies:" -ForegroundColor Cyan
    if ($packageJson.dependencies) {
        $packageJson.dependencies.PSObject.Properties | ForEach-Object {
            Write-Host "  - $($_.Name): $($_.Value)" -ForegroundColor Gray
        }
    }
}

Write-Host "`nStep 5: Cleaning up..." -ForegroundColor Yellow
Remove-Item -Recurse -Force $extractDir
Write-Host "Cleanup complete!" -ForegroundColor Green

Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "Installation complete!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "`nWARNING: Dependencies are not installed." -ForegroundColor Yellow
Write-Host "You may need to install these manually:" -ForegroundColor Yellow
Write-Host "  - adler-32" -ForegroundColor Gray
Write-Host "  - cfb" -ForegroundColor Gray
Write-Host "  - codepage" -ForegroundColor Gray
Write-Host "  - crc-32" -ForegroundColor Gray
Write-Host "  - ssf" -ForegroundColor Gray
Write-Host "  - wmf" -ForegroundColor Gray
Write-Host "  - word" -ForegroundColor Gray
Write-Host "`nOr get temporary internet access to run: npm install" -ForegroundColor Yellow
