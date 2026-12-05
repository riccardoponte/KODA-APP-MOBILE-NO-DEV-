# Crea la chiave di caricamento (upload key) per Google Play.
# - Chiede la password con gli asterischi visibili.
# - Crea ..\koda-upload.jks e ..\upload_certificate.pem (da caricare su Play Console).
# - Scrive android\keystore.properties per firmare l'app con Gradle.
# La password non viene mostrata ne' salvata altrove. keystore.properties e il .jks
# sono esclusi da GitHub (.gitignore): conservane una copia in un posto sicuro.

$ErrorActionPreference = 'Stop'
$androidDir = $PSScriptRoot
$rootDir = Split-Path $androidDir -Parent
$jks = Join-Path $rootDir 'koda-upload.jks'
$pem = Join-Path $rootDir 'upload_certificate.pem'
$props = Join-Path $androidDir 'keystore.properties'

# Trova keytool (PATH, JAVA_HOME o JDK Microsoft / Android Studio)
$keytool = (Get-Command keytool -ErrorAction SilentlyContinue).Source
if (-not $keytool) {
    $candidates = @()
    if ($env:JAVA_HOME) { $candidates += Join-Path $env:JAVA_HOME 'bin\keytool.exe' }
    $candidates += Get-ChildItem 'C:\Program Files\Microsoft\jdk-*\bin\keytool.exe' -ErrorAction SilentlyContinue | ForEach-Object FullName
    $candidates += 'C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe'
    $keytool = $candidates | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
}
if (-not $keytool) { Write-Host 'keytool non trovato: installa un JDK.' -ForegroundColor Red; Read-Host 'Premi Invio per chiudere'; exit 1 }

if (Test-Path $jks) {
    Write-Host "Esiste gia' una chiave: $jks" -ForegroundColor Yellow
    Write-Host 'Non la sovrascrivo. Se vuoi ricrearla, cancellala prima a mano.'
    Read-Host 'Premi Invio per chiudere'; exit 1
}

Write-Host ''
Write-Host 'Crea la password della chiave di Koda (almeno 6 caratteri).' -ForegroundColor Cyan
Write-Host 'Mentre scrivi vedrai degli asterischi.'
while ($true) {
    $p1 = Read-Host 'Password' -AsSecureString
    $p2 = Read-Host 'Ripeti la password' -AsSecureString
    $a = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($p1))
    $b = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($p2))
    if ($a -ne $b) { Write-Host 'Le password non coincidono, riprova.' -ForegroundColor Yellow; continue }
    if ($a.Length -lt 6) { Write-Host 'Servono almeno 6 caratteri, riprova.' -ForegroundColor Yellow; continue }
    if ($a -match '[^\x21-\x7E]') { Write-Host 'Usa solo lettere senza accenti, numeri e simboli (niente spazi o lettere accentate).' -ForegroundColor Yellow; continue }
    break
}
$b = $null

# La password passa a keytool tramite variabile d'ambiente del solo processo, non sulla riga di comando.
$env:KODA_KS_PASS = $a
& $keytool -genkeypair -keystore $jks -alias upload -keyalg RSA -keysize 2048 -sigalg SHA256withRSA -validity 10000 `
    -dname 'CN=Koda AI, O=Koda, C=IT' -storetype PKCS12 -storepass:env KODA_KS_PASS -keypass:env KODA_KS_PASS
if ($LASTEXITCODE -ne 0) { Remove-Item Env:KODA_KS_PASS; Write-Host 'Creazione della chiave non riuscita.' -ForegroundColor Red; Read-Host 'Premi Invio per chiudere'; exit 1 }
& $keytool -export -rfc -keystore $jks -alias upload -file $pem -storepass:env KODA_KS_PASS
Remove-Item Env:KODA_KS_PASS

# keystore.properties per Gradle (i caratteri speciali vanno protetti con \)
$escaped = $a.Replace('\', '\\').Replace(':', '\:').Replace('=', '\=')
$a = $null
@(
    'storeFile=../koda-upload.jks'
    "storePassword=$escaped"
    'keyAlias=upload'
    "keyPassword=$escaped"
) | Set-Content -Path $props -Encoding ASCII
$escaped = $null

Write-Host ''
Write-Host 'Fatto!' -ForegroundColor Green
Write-Host "Chiave:      $jks"
Write-Host "Certificato: $pem  (da caricare su Play Console)"
Write-Host 'Conserva una copia della chiave e della password in un posto sicuro.'
Read-Host 'Premi Invio per chiudere'
