# Script to install xlsx package offline
# Usage: Place xlsx-0.18.5.tgz in this directory, then run this script

Write-Host "Installing xlsx package offline..." -ForegroundColor Cyan

$packageFile = "xlsx-0.18.5.tgz"

if (Test-Path $packageFile) {
    Write-Host "Found $packageFile, installing..." -ForegroundColor Green
    npm install ./$packageFile
    if ($LASTEXITCODE -eq 0) {
        Write-Host "Successfully installed xlsx!" -ForegroundColor Green
        Write-Host "You can now start the server with: npm start" -ForegroundColor Yellow
    } else {
        Write-Host "Installation failed. Please check the error above." -ForegroundColor Red
    }
} else {
    Write-Host "Error: $packageFile not found in current directory." -ForegroundColor Red
    Write-Host "Please download xlsx-0.18.5.tgz from:" -ForegroundColor Yellow
    Write-Host "https://registry.npmjs.org/xlsx/-/xlsx-0.18.5.tgz" -ForegroundColor Yellow
    Write-Host "Or visit: https://www.npmjs.com/package/xlsx" -ForegroundColor Yellow
    Write-Host "`nPlace the downloaded file in: $PWD" -ForegroundColor Yellow
}
