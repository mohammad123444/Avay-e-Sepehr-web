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
  # the manager's own shortcuts always use the same address, so the browser keeps the manager identity
  $mine = "[InternetShortcut]`r`nURL=http://localhost:8080/desktop.html#lan`r`n"
  [IO.File]::WriteAllText((Join-Path ([Environment]::GetFolderPath('Startup')) 'آوای سپهر.url'), $mine)
  [IO.File]::WriteAllText((Join-Path ([Environment]::GetFolderPath('Desktop')) 'آوای سپهر.url'), $mine)
  # مطمئن می‌شود سرور واقعاً روشن شده است
  $ip = $null
  for ($i = 0; $i -lt 15 -and $null -eq $ip; $i++) {
    Start-Sleep -Seconds 1
    try { $ip = @((Invoke-RestMethod 'http://127.0.0.1:8080/lan/data' -Headers @{ 'X-Lan' = '1' } -TimeoutSec 3).ips) -join '  ,  ' }
    catch { if ($_.Exception.Response.StatusCode.value__ -eq 401) { $ip = '(ipconfig)' } }
  }
  if ($null -eq $ip) { throw 'سرور روشن نشد' }
  Say "آماده شد.`n`nبرای رایانه‌های دیگر: پوشهٔ «برای همکاران» را به آن‌ها بدهید تا روی «اینجا کلیک کنید» دوبار کلیک کنند.`n`nاگر پوشه کار نکرد، در رایانهٔ دیگر این عدد را بنویسید:`n$ip"
} catch {
  Say "راه‌اندازی انجام نشد. از این پیغام عکس بگیرید:`n`n$_"
}
