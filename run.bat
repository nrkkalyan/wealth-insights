@echo off
rem Builds and starts Omega Insights with one command.
rem
rem   run.bat            build (UI + API) and start on http://localhost:8080
rem   run.bat start      start the last build without building again
rem   run.bat dev        hot reload: API and UI dev server in two new windows (UI on http://localhost:5173)
rem   run.bat help       this text
rem
rem   set PORT=9090 before run.bat (or run.bat start) to use another port; set NO_BROWSER=1 to not open the browser. Tests are skipped when building;
rem   run "mvnw.cmd package" to build with them.
setlocal
cd /d "%~dp0"

if not defined PORT set "PORT=8080"

if /i "%~1"=="help" goto help
if /i "%~1"=="-h" goto help
if /i "%~1"=="/?" goto help
if /i "%~1"=="dev" goto dev
if /i "%~1"=="start" goto start
if not "%~1"=="" (
    echo Unknown option: %~1
    goto help
)

rem ---------- build ----------
call :need java "a JDK 25 or newer" || exit /b 1
echo Building the UI and the API (the first build downloads Node and dependencies, so it takes a while)...
call mvnw.cmd -q package -DskipTests
if errorlevel 1 (
    echo.
    echo The build failed. If "npm run dev" is running, stop it first: it can lock files in web\node_modules.
    exit /b 1
)

rem ---------- start ----------
:start
call :need java "a JDK 25 or newer" || exit /b 1
set "JAR="
for %%f in (api\target\omega-insights-api-*.jar) do set "JAR=%%f"
if not defined JAR (
    echo No build found in api\target. Run "run.bat" without options to build first.
    exit /b 1
)
call :portfree %PORT% || exit /b 1
echo.
echo Starting Omega Insights on http://localhost:%PORT%   (Ctrl+C stops it)
echo Sign in with u-admin (admin) or u-alex, u-sam, u-jordan (business users).
echo.
rem Open the browser once the server answers, without holding up the server's own output.
if not defined NO_BROWSER start "" /b powershell -NoProfile -Command "for ($i = 0; $i -lt 120; $i++) { try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 'http://localhost:%PORT%/api/settings' > $null; Start-Process 'http://localhost:%PORT%'; break } catch { Start-Sleep 1 } }"
java -jar "%JAR%" --server.port=%PORT%
exit /b %errorlevel%

rem ---------- dev: hot reload ----------
:dev
call :need java "a JDK 25 or newer" || exit /b 1
call :need npm "Node 20 or newer" || exit /b 1
rem The UI dev server sends /api to port 8080 (web\vite.config.ts).
call :portfree 8080 || exit /b 1
if not exist web\node_modules (
    echo Installing the UI's packages...
    pushd web
    call npm install
    if errorlevel 1 (
        popd
        exit /b 1
    )
    popd
)
start "Omega Insights API" cmd /k "mvnw.cmd -pl api -am compile spring-boot:run"
start "Omega Insights UI" /d web cmd /k "npm run dev -- --open"
echo The API (port 8080) and the UI (http://localhost:5173) are starting in two new windows.
echo Close those windows, or press Ctrl+C in them, to stop.
exit /b 0

:help
echo.
echo   run.bat            build (UI + API) and start on http://localhost:%PORT%
echo   run.bat start      start the last build without building again
echo   run.bat dev        hot reload: API and UI dev server in two new windows
echo.
echo   set PORT=9090 first to use another port (not for dev); set NO_BROWSER=1 to not open the browser.
exit /b 0

rem ---------- helpers ----------
:need
where %1 >nul 2>nul
if errorlevel 1 (
    echo %1 was not found. Install %~2 and make sure it is on the PATH.
    exit /b 1
)
exit /b 0

:portfree
netstat -ano | findstr /r /c:":%1 .*LISTENING" >nul
if not errorlevel 1 (
    echo Port %1 is already in use. Stop whatever runs there, or set another port: set PORT=9090
    exit /b 1
)
exit /b 0
