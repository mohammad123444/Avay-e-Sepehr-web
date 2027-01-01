# LAN server for Avaye Sepehr: serves the app and stores shared reminders in lan-data.json
$Port = 8080
$Password = ''   # optional, ASCII
$root = [IO.Path]::GetFullPath($PSScriptRoot)
$file = Join-Path $root 'lan-data.json'
$utf8 = New-Object Text.UTF8Encoding $false
$db = @{ groups = @(); items = @(); names = @{} }
if (Test-Path $file) { $j = [IO.File]::ReadAllText($file, $utf8) | ConvertFrom-Json; $db = @{ groups = @($j.groups); items = @($j.items); names = @{} }; if ($j.names) { foreach ($p in $j.names.PSObject.Properties) { $db.names[$p.Name] = @($p.Value) } } }
$types = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.mjs'='text/javascript'; '.css'='text/css'; '.png'='image/png'; '.webp'='image/webp'; '.woff2'='font/woff2'; '.wasm'='application/wasm'; '.gz'='application/gzip'; '.webmanifest'='application/manifest+json' }

function Send($s, $code, $type, [byte[]]$body) {
  $h = [Text.Encoding]::ASCII.GetBytes("HTTP/1.1 $code`r`nContent-Type: $type`r`nContent-Length: $($body.Length)`r`nCache-Control: no-cache`r`nConnection: close`r`n`r`n")
  $s.Write($h, 0, $h.Length); $s.Write($body, 0, $body.Length)
}

# addresses of real adapters only (no VPN / virtual ones); adapters with a gateway first choice
function Get-LanIps {
  $main = @(); $other = @()
  foreach ($n in [Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces()) {
    if ("$($n.OperationalStatus)" -ne 'Up' -or "$($n.NetworkInterfaceType)" -match 'Loopback|Tunnel|Ppp') { continue }
    $p = $n.GetIPProperties()
    $virtual = "$($n.Name) $($n.Description)" -match 'virtual|vpn|vmware|hyper-v|wireguard|wintun|tap-|tunnel'
    $gate = @($p.GatewayAddresses | Where-Object { $_.Address.AddressFamily -eq 'InterNetwork' -and "$($_.Address)" -ne '0.0.0.0' }).Count -gt 0
    foreach ($u in $p.UnicastAddresses) {
      $ip = "$($u.Address)"
      if ($u.Address.AddressFamily -ne 'InterNetwork' -or $ip -like '169.254.*') { continue }
      if ($gate -and -not $virtual) { $main += $ip } else { $other += $ip }
    }
  }
  if ($main.Count) { return $main }
  return $other
}
$seen = @{}
function State {
  $names = @($seen.Keys | Where-Object { ((Get-Date) - $seen[$_]).TotalSeconds -lt 90 } | Sort-Object)
  return @{ groups = @($db.groups); items = @($db.items); names = $db.names; users = $names; ips = @(Get-LanIps); pc = "$env:COMPUTERNAME" }
}
# write to a temp file first, keep one backup per day (last 30)
function Save {
  $tmp = "$file.tmp"
  [IO.File]::WriteAllText($tmp, (ConvertTo-Json -InputObject $db -Depth 5), $utf8)
  $dir = Join-Path $root 'lan-backup'
  if (-not (Test-Path $dir)) { [void](New-Item -ItemType Directory $dir) }
  $day = Join-Path $dir ((Get-Date -Format 'yyyy-MM-dd') + '.json')
  if ((Test-Path $file) -and -not (Test-Path $day)) { Copy-Item $file $day }
  Get-ChildItem $dir -Filter *.json | Sort-Object Name -Descending | Select-Object -Skip 30 | Remove-Item
  Move-Item $tmp $file -Force
}

function Serve($c) {
  $s = $c.GetStream(); $s.ReadTimeout = 3000; $s.WriteTimeout = 10000
  $head = New-Object Text.StringBuilder
  while (-not $head.ToString().EndsWith("`r`n`r`n")) { $b = $s.ReadByte(); if ($b -lt 0 -or $head.Length -gt 16000) { return }; [void]$head.Append([char]$b) }
  $lines = $head.ToString() -split "`r`n"
  $method, $url, $null = $lines[0] -split ' '
  $h = @{}; foreach ($l in $lines[1..($lines.Length-1)]) { if ($l -match '^([^:]+):\s*(.*)$') { $h[$matches[1]] = $matches[2] } }
  $path = [Uri]::UnescapeDataString(($url -split '\?')[0])
  if ($path.StartsWith('/lan/')) {
    if ($h['X-Lan'] -ne '1' -or ($Password -and [Uri]::UnescapeDataString("$($h['X-Key'])") -cne $Password)) { Send $s '401 Unauthorized' 'text/plain' @(); return }
    $who = [Uri]::UnescapeDataString("$($h['X-Name'])")
    if ($who) { $seen[$who] = Get-Date }
    # remember every name of each browser, newest last
    if ($who -and $h['X-Uid']) {
      $id = [BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash($utf8.GetBytes("$($h['X-Uid'])"))).Replace('-', '').ToLower()
      $old = @($db.names[$id] | Where-Object { $_ })
      if (-not $old.Count -or $old[-1] -cne $who) { $db.names[$id] = @($old | Where-Object { $_ -cne $who }) + $who; Save }
    }
    if ($method -eq 'POST') {
      $n = [int]$h['Content-Length']; if ($n -le 0 -or $n -gt 100000) { return }
      $buf = New-Object byte[] $n; $got = 0
      while ($got -lt $n) { $r = $s.Read($buf, $got, $n - $got); if ($r -le 0) { return }; $got += $r }
      $op = $utf8.GetString($buf) | ConvertFrom-Json
      # who is asking: hash of the browser secret
      $me = [BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash($utf8.GetBytes("$($h['X-Uid'])"))).Replace('-', '').ToLower()
      if (-not $h['X-Uid']) { Send $s '403 Forbidden' 'text/plain' @(); return }
      # "done" needs the reminder creator or the group manager; others can only ask for approval
      if ($op.type -eq 'status') {
        $it = $db.items | Where-Object { $_.id -eq $op.id }
        $boss = ($db.groups | Where-Object { $_.id -eq $it.group }).owner
        $lead = -not $boss -or $boss -eq $me -or $it.owner -eq $me
        $new = "$($op.status)"
        if (-not $it -or @('', 'pending', 'done') -cnotcontains $new -or (-not $lead -and ($new -eq 'done' -or $it.status -eq 'done'))) { Send $s '403 Forbidden' 'text/plain' @(); return }
        $it | Add-Member -NotePropertyName status -NotePropertyValue $new -Force
        Save
        Send $s '200 OK' 'application/json; charset=utf-8' $utf8.GetBytes((ConvertTo-Json -InputObject (State) -Depth 5 -Compress)); return
      }
      $old = $null
      if ($op.type -eq 'group') { $old = $db.groups | Where-Object { $_.id -eq $op.value.id } }
      if ($op.type -eq 'item') { $old = $db.items | Where-Object { $_.id -eq $op.value.id } }
      if ($op.type -eq 'del') { $old = $db.items | Where-Object { $_.id -eq $op.id } }
      $ok = -not $old -or -not $old.owner -or $old.owner -eq $me
      if ($op.type -eq 'del' -and $old) {
        $boss = ($db.groups | Where-Object { $_.id -eq $old.group }).owner
        $ok = $old.owner -eq $me -or $boss -eq $me
      }
      if (-not $ok) { Send $s '403 Forbidden' 'text/plain' @(); return }
      if ($op.type -ne 'del') {
        $owner = if ($old) { $old.owner } else { $me }
        $op.value | Add-Member -NotePropertyName owner -NotePropertyValue $owner -Force
      }
      if ($op.type -eq 'item') { $op.value | Add-Member -NotePropertyName status -NotePropertyValue "$($old.status)" -Force }
      if ($op.type -eq 'group') { $db.groups = @($db.groups | Where-Object { $_.id -ne $op.value.id }) + $op.value }
      if ($op.type -eq 'item') { $db.items = @($db.items | Where-Object { $_.id -ne $op.value.id }) + $op.value }
      if ($op.type -eq 'del') { $db.items = @($db.items | Where-Object { $_.id -ne $op.id }) }
      Save
    }
    Send $s '200 OK' 'application/json; charset=utf-8' $utf8.GetBytes((ConvertTo-Json -InputObject (State) -Depth 5 -Compress)); return
  }
  if ($path -eq '/') { $path = '/desktop.html' }
  $full = [IO.Path]::GetFullPath((Join-Path $root $path.TrimStart('/')))
  $type = $types[[IO.Path]::GetExtension($full).ToLower()]
  if ($type -and $full.StartsWith($root.TrimEnd('\') + '\') -and (Test-Path $full -PathType Leaf)) { Send $s '200 OK' $type ([IO.File]::ReadAllBytes($full)) }
  else { Send $s '404 Not Found' 'text/plain' @() }
}

$listener = New-Object Net.Sockets.TcpListener ([Net.IPAddress]::Any), $Port
$listener.Start()
Write-Host "Server is running. Keep this window open. Type this address in the app:"
Get-LanIps | ForEach-Object { Write-Host "  $_    (or open http://$($_):$Port )" }
$clients = New-Object Collections.ArrayList
while ($true) {
  while ($listener.Pending()) { [void]$clients.Add(@{ c = $listener.AcceptTcpClient(); t = Get-Date }) }
  foreach ($x in @($clients)) {
    if ($x.c.Available -gt 0) { try { Serve $x.c } catch { Write-Host $_ }; $x.c.Close(); $clients.Remove($x) }
    elseif (((Get-Date) - $x.t).TotalSeconds -gt 15) { $x.c.Close(); $clients.Remove($x) }
  }
  Start-Sleep -Milliseconds 20
}
