@echo off
REM Özlük demo - derleme ve paketleme (geliştirme bilgisayarında bir kez çalıştırılır)
REM Gereken: .NET 10 SDK  (https://dotnet.microsoft.com/download)
setlocal
cd /d "%~dp0"

echo [0/2] Arayuz birlestiriliyor (Python gerekir)...
pushd ui-src
python build.py ..\src\Ozluk.App\Ui\index.html
set RC=%errorlevel%
popd
if not "%RC%"=="0" (echo HATA: arayuz birlestirilemedi & exit /b 1)

echo [1/2] Yayinlaniyor (tek dosya, kurulum gerektirmez)...
dotnet publish src\Ozluk.App\Ozluk.App.csproj -c Release -o publish
if errorlevel 1 (echo HATA: derleme basarisiz & exit /b 1)

echo [2/2] Tamam.
echo.
echo Cikti klasoru: %~dp0publish
echo   OzlukDemo.exe  (arayuz exe icine gomulu)
echo Sabit surum WebView2 icin README.md "Adim 3" bolumune bakin.
endlocal
