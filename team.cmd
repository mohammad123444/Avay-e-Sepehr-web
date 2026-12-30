@echo off
copy /y "%~dp0*.url" "%USERPROFILE%\Desktop\" >nul
copy /y "%~dp0*.url" "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\" >nul
for %%f in ("%~dp0*.url") do start "" "%%f"
