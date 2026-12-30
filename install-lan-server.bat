@echo off
net session >nul 2>&1 || (echo Right-click this file and choose "Run as administrator" & pause & exit /b)
netsh advfirewall firewall add rule name="AvayeSepehrLan" dir=in action=allow protocol=TCP localport=8080 profile=private,domain
schtasks /create /tn AvayeSepehrLan /sc onlogon /tr "\"%~dp0start-lan-server.bat\"" /f
echo Done. The server will start at every logon.
pause
