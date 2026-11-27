<#
  Compila el APK de Corazón Chilango (P17, docs/INSTALAR_APK.md) con el Java, el SDK de Android y el Node de Windows:
  Gradle no puede usar esas herramientas desde dentro de WSL. Lo llama tools/compilar_apk.sh; también se puede correr
  en PowerShell con -ExecutionPolicy Bypass (solo para esta ejecución).

  Pasos: revisa espacio y herramientas, copia app/ a una carpeta de trabajo en Windows (sin node_modules), instala
  dependencias si cambiaron, genera el proyecto de Android (expo prebuild) y compila con Gradle con la memoria
  contenida (Windows comparte la RAM con WSL y Docker). Deja el .apk en -Salida.
#>
param(
  [Parameter(Mandatory = $true)] [string]$Origen,   # la carpeta app/ del proyecto (ruta de Windows)
  [Parameter(Mandatory = $true)] [string]$Salida,   # dónde dejar el .apk
  [string]$Servidor = "",                           # dirección por omisión; si no, la IP Wi-Fi de esta computadora
  [string]$Trabajo = "C:\cca",                    # corta a propósito: las rutas de C++ de React Native son muy largas
  [string]$CMake = "3.31.6",                      # trae ninja 1.12, que acepta rutas de más de 260 caracteres
  [int]$MinimoGB = 15
)
$ErrorActionPreference = "Stop"
function Paso([string]$texto) { Write-Host ""; Write-Host "== $texto" }

Paso "Revisando espacio y herramientas"
$libre = [math]::Round((Get-PSDrive C).Free / 1GB, 1)
if ($libre -lt $MinimoGB) { throw "Hay $libre GB libres en C:; se necesitan al menos $MinimoGB." }
foreach ($comando in "node", "npm") {
  if (-not (Get-Command $comando -ErrorAction SilentlyContinue)) { throw "Falta $comando en Windows." }
}
if (-not $env:ANDROID_HOME) { $env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk" }
if (-not (Test-Path $env:ANDROID_HOME)) { throw "No está el SDK de Android en $env:ANDROID_HOME." }
$cmakeDir = Join-Path $env:ANDROID_HOME "cmake\$CMake"
if (-not (Test-Path "$cmakeDir\bin\ninja.exe")) {
  throw "Falta CMake $CMake en el SDK. Instálelo con: sdkmanager --install `"cmake/$CMake`" (o desde Android Studio)."
}
Write-Host "C: libre: $libre GB"

if (-not $Servidor) {
  $ip = Get-NetIPAddress -AddressFamily IPv4 |
    Where-Object { $_.InterfaceAlias -match "Wi-Fi|WLAN|Inal" -and $_.IPAddress -notlike "169.254.*" } |
    Select-Object -First 1 -ExpandProperty IPAddress
  $Servidor = if ($ip) { "http://${ip}:8000" } else { "http://localhost:8000" }
}
Write-Host "Servidor por omisión en el APK: $Servidor (se cambia en la app, en «Servidor»)"

Paso "Copiando la app fuera de WSL"
$app = Join-Path $Trabajo "app"
New-Item -ItemType Directory -Force -Path $app | Out-Null
robocopy $Origen $app /MIR /XD node_modules .expo android ios dist web-build /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -ge 8) { throw "robocopy falló (código $LASTEXITCODE)." }
Set-Location $app
$env:CI = "1"
$env:EXPO_PUBLIC_API_URL = $Servidor

Paso "Instalando dependencias"
$huella = (Get-FileHash package-lock.json).Hash
$marca = Join-Path $Trabajo "package-lock.hash"
if ((Test-Path node_modules) -and (Test-Path $marca) -and ((Get-Content $marca) -eq $huella)) {
  Write-Host "package-lock.json no cambió: se reutiliza node_modules."
} else {
  npm ci --no-audit --no-fund
  if ($LASTEXITCODE -ne 0) { throw "npm ci falló." }
  Set-Content $marca $huella
}

Paso "Generando el proyecto de Android (expo prebuild)"
npx expo prebuild --platform android --clean --no-install
if ($LASTEXITCODE -ne 0) { throw "expo prebuild falló." }

# CMake $CMake para todos los módulos nativos: el 3.22.1 trae ninja 1.10, que falla con rutas de más de 260 caracteres.
Add-Content "android\local.properties" ("cmake.dir=" + ($cmakeDir -replace "\\", "/"))

Paso "Compilando con Gradle"
$propiedades = "android\gradle.properties"
$propias = @{
  "org.gradle.jvmargs"        = "-Xmx2048m -XX:MaxMetaspaceSize=512m"
  "org.gradle.workers.max"    = "2"
  "org.gradle.parallel"       = "false"
  "kotlin.daemon.jvmargs"     = "-Xmx1024m"
  "reactNativeArchitectures"  = "arm64-v8a"  # la de los teléfonos actuales: compila 4 veces menos código nativo
}
$lineas = Get-Content $propiedades | Where-Object { $clave = ($_ -split "=", 2)[0].Trim(); -not $propias.ContainsKey($clave) }
$lineas += $propias.GetEnumerator() | ForEach-Object { "$($_.Key)=$($_.Value)" }
Set-Content $propiedades $lineas
Push-Location android
.\gradlew.bat assembleRelease --no-daemon --console=plain
$codigo = $LASTEXITCODE
Pop-Location
if ($codigo -ne 0) { throw "Gradle falló (código $codigo)." }

Paso "Copiando el APK"
$apk = Get-Item "android\app\build\outputs\apk\release\app-release.apk"
New-Item -ItemType Directory -Force -Path $Salida | Out-Null
$destino = Join-Path $Salida ("corazon-chilango-" + (Get-Date -Format "yyyyMMdd-HHmm") + ".apk")
Copy-Item $apk.FullName $destino
Write-Host ("APK: " + $destino + " (" + [math]::Round($apk.Length / 1MB, 1) + " MB)")
Write-Host ("C: libre después: " + [math]::Round((Get-PSDrive C).Free / 1GB, 1) + " GB")
