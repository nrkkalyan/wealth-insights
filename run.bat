@echo off
rem Builds and starts Omega Insights with one command.
rem
rem   run.bat            build (UI + API) and start on http://localhost:8080
rem   run.bat start      start the last build without building again
rem   run.bat dev        hot reload: API and UI dev server in two new windows (UI on http://localhost:5173)
rem   run.bat help       this text
rem   run.bat fresh      (also after start or dev) drop the local H2 database and build it again from the changelog
rem
rem   Each of them takes Spring profiles after it, e.g. "run.bat mssql", "run.bat start mssql",
rem   "run.bat dev mssql". Without one the app runs with the local profile (H2 and the demo data), or with
rem   SPRING_PROFILES_ACTIVE when that is set. A profile is the name of an api\src\main\resources\application-<name>.yml.
rem
rem   set PORT=9090 before run.bat (or run.bat start) to use another port; set NO_BROWSER=1 to not open the browser. Tests are skipped when building;
rem   run "mvnw.cmd package" to build with them.
setlocal
cd /d "%~dp0"

if not defined PORT set "PORT=8080"

if /i "%~1"=="help" goto help
if /i "%~1"=="-h" goto help
if /i "%~1"=="/?" goto help
set "MODE=build"
if /i "%~1"=="dev" set "MODE=dev"
if /i "%~1"=="start" set "MODE=start"
if not "%MODE%"=="build" shift

rem ---------- profiles: every remaining argument (cmd splits "a,b" into two, so both forms work) ----------
set "PROFILES="
:nextprofile
if "%~1"=="" goto profilesdone
if /i "%~1"=="fresh" (
    set "OMEGA_DB_RECREATE=true"
    shift
    goto nextprofile
)
if not exist "api\src\main\resources\application-%~1.yml" (
    echo Unknown option or profile: %~1
    call :help
    exit /b 1
)
if defined PROFILES (set "PROFILES=%PROFILES%,%~1") else set "PROFILES=%~1"
shift
goto nextprofile
:profilesdone
if defined PROFILES set "SPRING_PROFILES_ACTIVE=%PROFILES%"
if defined SPRING_PROFILES_ACTIVE (set "SHOWN_PROFILES=%SPRING_PROFILES_ACTIVE%") else set "SHOWN_PROFILES=local"
echo Profile: %SHOWN_PROFILES%
if /i "%OMEGA_DB_RECREATE%"=="true" echo The local database is dropped and built again on start ^(local profile only^).
if "%MODE%"=="dev" goto dev
if "%MODE%"=="start" goto start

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
    echo No build found in api\target. Run "run.bat" without "start" to build first.
    exit /b 1
)
call :portfree %PORT% || exit /b 1
echo.
echo Starting Omega Insights on http://localhost:%PORT%   (Ctrl+C stops it)
if /i "%SHOWN_PROFILES%"=="local" (
    echo Sign in with u-admin ^(admin^) or u-alex, u-sam, u-jordan ^(business users^).
) else (
    echo Sign in with a user id from the app_user table ^(the demo users exist only with the demo data^).
)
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
echo   run.bat [profiles]          build (UI + API) and start on http://localhost:%PORT%
echo   run.bat start [profiles]    start the last build without building again
echo   run.bat dev [profiles]      hot reload: API and UI dev server in two new windows
echo   add "fresh" to any of them to drop the local H2 database and build it again, e.g. "run.bat start fresh"
echo.
echo   profiles: Spring profiles, e.g. "run.bat mssql". Without one: local (H2 and the demo data),
echo   or SPRING_PROFILES_ACTIVE when that is set. Available:
for %%f in (api\src\main\resources\application-*.yml) do call :showprofile %%~nf
echo.
echo   set PORT=9090 first to use another port (not for dev); set NO_BROWSER=1 to not open the browser.
exit /b 0

rem ---------- helpers ----------
:showprofile
set "P=%~1"
set "P=%P:application-=%"
echo     %P%
exit /b 0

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
