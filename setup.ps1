# راه‌اندازی یک‌باره: فایروال، اجرای خودکار و ساخت میان‌بر
Add-Type -AssemblyName System.Windows.Forms
function Say($text) { [void][Windows.Forms.MessageBox]::Show($text, 'آوای سپهر', 'OK', 'Information', 'Button1', 'RightAlign, RtlReading') }
try {
  $ErrorActionPreference = 'Stop'
  Get-NetFirewallRule -DisplayName 'AvayeSepehrLan' -ErrorAction SilentlyContinue | Remove-NetFirewallRule
  [void](New-NetFirewallRule -DisplayName 'AvayeSepehrLan' -Direction Inbound -Action Allow -Protocol TCP -LocalPort 8080)
  $server = Join-Path $PSScriptRoot 'lan-server.ps1'
  $action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$server`""
  $trigger = New-ScheduledTaskTrigger -AtStartup
  # با روشن شدن رایانه اجرا می‌شود، حتی اگر کسی وارد ویندوز نشود؛ با دسترسی محدود
  $who = New-ScheduledTaskPrincipal -UserId 'S-1-5-19' -LogonType ServiceAccount
  & icacls.exe $PSScriptRoot /grant '*S-1-5-19:(OI)(CI)M' /Q | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'دسترسی پوشه تنظیم نشد' }
  $settings = New-ScheduledTaskSettingsSet -ExecutionTimeLimit 0 -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
  Stop-ScheduledTask -TaskName 'AvayeSepehrLan' -ErrorAction SilentlyContinue
  [void](Register-ScheduledTask -TaskName 'AvayeSepehrLan' -Action $action -Trigger $trigger -Settings $settings -Principal $who -Force)
  Start-ScheduledTask -TaskName 'AvayeSepehrLan'
  $link = "[InternetShortcut]`r`nURL=http://$($env:COMPUTERNAME):8080/desktop.html#lan`r`n"
  $team = Join-Path $PSScriptRoot 'برای همکاران'
  [void](New-Item -ItemType Directory -Force $team)
  Copy-Item (Join-Path $PSScriptRoot 'team.cmd') (Join-Path $team 'اینجا کلیک کنید.bat') -Force
  [IO.File]::WriteAllText((Join-Path $team 'آوای سپهر.url'), $link)
  [IO.File]::WriteAllText((Join-Path ([Environment]::GetFolderPath('Startup')) 'آوای سپهر.url'), $link)
  [IO.File]::WriteAllText((Join-Path ([Environment]::GetFolderPath('Desktop')) 'آوای سپهر.url'), $link)
  $ip = ([Net.Dns]::GetHostAddresses([Net.Dns]::GetHostName()) | Where-Object { $_.AddressFamily -eq 'InterNetwork' -and "$_" -notlike '169.254.*' }) -join '  ,  '
  Say "آماده شد.`n`nبرای رایانه‌های دیگر: پوشهٔ «برای همکاران» را به آن‌ها بدهید تا روی «اینجا کلیک کنید» دوبار کلیک کنند.`n`nبرای گوشی، این عدد را وارد کنید:`n$ip"
} catch {
  Say "راه‌اندازی انجام نشد. از این پیغام عکس بگیرید:`n`n$_"
}
