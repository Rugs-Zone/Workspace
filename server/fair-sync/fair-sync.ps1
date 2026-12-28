# Fair Costing folder sync (16 Dec 2026). Sends new photos from the fair folder to Rugs Zone > Fair Costing.
#   setup  : fair-sync.ps1 -Setup     asks for the sync key once, then runs by itself every 2 minutes
#   again  : fair-sync.ps1 -Reschedule  keeps the saved key, installs this newest script and the 2-minute timer
#   remove : fair-sync.ps1 -Remove    stops the automatic runs and forgets the key
# It only READS the photo folder. Every "HTX27 LOT x" folder is a lot. A file inside a folder with SHADE in its name is a shade card.
# The key (made in Fair Costing > Articles > Folder sync) can only add articles and photos. It is kept encrypted for this Windows user.
param([switch]$Setup, [switch]$Remove, [switch]$Reschedule, [switch]$Watch, [string]$CardList)   # -CardList list.json : [{no, lot, file}] - sends these photos in full size as shade cards, once
$ErrorActionPreference = 'Stop'
$Root = '\\10.0.10.3\Team photography\Fairs\HEIMTEXTILE FAIR 2027'
$Api  = 'https://asbgfjngxsabnnzgxugu.supabase.co/functions/v1/faircosting-api'
$Dir  = Join-Path $env:LOCALAPPDATA 'FairCostingSync'; $KeyFile = Join-Path $Dir 'key.xml'; $Log = Join-Path $Dir 'sync.log'; $Ready = Join-Path $Dir 'ready'
$Task = 'Rugs Zone Fair Costing folder sync'
New-Item -ItemType Directory -Force $Dir | Out-Null
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; [Net.ServicePointManager]::DefaultConnectionLimit = 12
function Write-SyncLog($m) { $l = (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '  ' + $m; Add-Content -LiteralPath $Log -Value $l -Encoding UTF8; Write-Host $l }

if ($Remove) { Unregister-ScheduledTask -TaskName $Task -Confirm:$false -ErrorAction SilentlyContinue; Unregister-ScheduledTask -TaskName "$Task watch" -Confirm:$false -ErrorAction SilentlyContinue; Remove-Item -LiteralPath $KeyFile -ErrorAction SilentlyContinue; Write-Host 'Automatic sync removed.'; return }
if ($Reschedule) {
  if (-not (Test-Path -LiteralPath $KeyFile)) { Write-Host 'No saved key. Run with -Setup first.' -ForegroundColor Yellow; return }
  $me = $MyInvocation.MyCommand.Path; $copy = Join-Path $Dir 'fair-sync.ps1'; if ($me -ne $copy) { Copy-Item -LiteralPath $me -Destination $copy -Force }
  $a = New-ScheduledTaskAction -Execute 'conhost.exe' -Argument "--headless powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$copy`""
  $t = New-ScheduledTaskTrigger -Once -At (Get-Date).AddSeconds(5) -RepetitionInterval (New-TimeSpan -Minutes 2)
  $s = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Hours 6)
  Register-ScheduledTask -TaskName $Task -Action $a -Trigger $t -Settings $s -Force | Out-Null
  $a2 = New-ScheduledTaskAction -Execute 'conhost.exe' -Argument "--headless powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$copy`" -Watch"
  $t2 = New-ScheduledTaskTrigger -Once -At (Get-Date).AddSeconds(10) -RepetitionInterval (New-TimeSpan -Minutes 5)
  $s2 = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Hours 2)
  Register-ScheduledTask -TaskName "$Task watch" -Action $a2 -Trigger $t2 -Settings $s2 -Force | Out-Null
  Write-Host 'Done. The folder sync now reacts within seconds of a change (and still checks every 2 minutes).' -ForegroundColor Green; return
}
if ($Setup) {
  $plain = ''
  while (-not $plain) {   # takes the key from the clipboard, so nothing has to be pasted
    Read-Host 'In Fair Costing > Folder sync click Copy, then come back here and press Enter' | Out-Null
    $m = [regex]::Match([string](Get-Clipboard -Raw), 'fcs_[A-Za-z0-9_-]{43}')
    if ($m.Success) { $plain = $m.Value } else { Write-Host 'No sync key is copied yet. Click Copy in Fair Costing first.' -ForegroundColor Yellow }
  }
  try { $r = Invoke-RestMethod -Method Post -Uri $Api -ContentType 'application/json' -Body (@{ action = 'syncNames'; sync_key = $plain } | ConvertTo-Json) } catch { Write-Host 'This key was not accepted. Please make a new one in Fair Costing and try again.' -ForegroundColor Red; return }
  (ConvertTo-SecureString $plain -AsPlainText -Force) | Export-Clixml -LiteralPath $KeyFile
  $me = $MyInvocation.MyCommand.Path; $copy = Join-Path $Dir 'fair-sync.ps1'; if ($me -ne $copy) { Copy-Item -LiteralPath $me -Destination $copy -Force }
  $a = New-ScheduledTaskAction -Execute 'conhost.exe' -Argument "--headless powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$copy`""
  $t = New-ScheduledTaskTrigger -Once -At (Get-Date).AddSeconds(5) -RepetitionInterval (New-TimeSpan -Minutes 2)
  $s = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Hours 6)
  Register-ScheduledTask -TaskName $Task -Action $a -Trigger $t -Settings $s -Force | Out-Null
  Write-Host 'Done. The folder sync has started and will check for new photos every 2 minutes.' -ForegroundColor Green; return
}

if (-not (Test-Path -LiteralPath $KeyFile)) { Write-Host 'Run with -Setup first.'; return }
if ($Watch) {   # real time: wait for a change in the photo folder, then run one normal sync a few seconds later (the 2-minute task stays as the safety net)
  $wm = New-Object Threading.Mutex($false, 'FairCostingWatch'); if (-not $wm.WaitOne(0)) { return }
  $copy = Join-Path $Dir 'fair-sync.ps1'; $started = Get-Date
  $st = [hashtable]::Synchronized(@{ dirty = $true; at = (Get-Date).AddSeconds(-10) })
  $w = New-Object IO.FileSystemWatcher $Root; $w.IncludeSubdirectories = $true; $w.InternalBufferSize = 65536
  $w.NotifyFilter = [IO.NotifyFilters]'FileName, DirectoryName, LastWrite, Size'
  foreach ($ev in 'Created', 'Changed', 'Deleted', 'Renamed', 'Error') { Register-ObjectEvent -InputObject $w -EventName $ev -MessageData $st -Action { $Event.MessageData.dirty = $true; $Event.MessageData.at = Get-Date } | Out-Null }
  $w.EnableRaisingEvents = $true; Write-SyncLog 'Watching the photo folder for changes.'
  while (((Get-Date) - $started).TotalMinutes -lt 100) {
    Start-Sleep -Seconds 3
    if ($st.dirty -and (((Get-Date) - $st.at).TotalSeconds -ge 5)) {   # 5 quiet seconds: a big photo may still be copying
      $st.dirty = $false
      try { & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $copy | Out-Null } catch { Write-SyncLog "Watch run failed: $($_.Exception.Message)" }
    }
  }
  $w.EnableRaisingEvents = $false; $w.Dispose(); return   # the 5-minute task starts a fresh watcher
}
$mutex = New-Object Threading.Mutex($false, $(if ($CardList) { 'FairCostingCards' } else { 'FairCostingSync' })); if (-not $mutex.WaitOne(0)) { return }
try {
  if ((Test-Path -LiteralPath $Log) -and (Get-Item -LiteralPath $Log).Length -gt 2MB) { Move-Item -LiteralPath $Log -Destination "$Log.old" -Force }
  $key = (New-Object Net.NetworkCredential('', (Import-Clixml -LiteralPath $KeyFile))).Password
  function Send-Note($m) { try { Invoke-RestMethod -Method Post -Uri $Api -ContentType 'application/json' -Body (@{ action = 'syncNote'; sync_key = $key; error = $m } | ConvertTo-Json) -TimeoutSec 30 | Out-Null } catch { } }   # tells Fair Costing why nothing was synced
  if (-not (Test-Path -LiteralPath $Root)) { Write-SyncLog 'The photo server cannot be reached now.'; Send-Note 'The photo folder on the office PC cannot be reached.'; return }
  $had = Invoke-RestMethod -Method Post -Uri $Api -ContentType 'application/json' -Body (@{ action = 'syncNames'; sync_key = $key } | ConvertTo-Json)
  $names = @{}; foreach ($p in $had.names.PSObject.Properties) { $h = @{}; foreach ($n in $p.Value) { $h[$n.ToLower()] = 1 }; $names[$p.Name] = $h }
  $cards = @{}; foreach ($c in $had.cards) { $cards[$c] = 1 }; $gone = @{}; foreach ($c in $had.removed) { $gone[$c] = 1 }
  $strict = '^(RC-?[A-Z]+\d*-\d+)(?:\s*\(\d+\)|\s*_\d+|-\d|)\.(jpe?g|png)$'; $old = (Get-Date).AddMinutes(-1)   # a file still being copied waits for the next run
  $jobs = @{}; $odd = 0; $cards2 = @{}; $seen = New-Object Collections.ArrayList; $lotNames = @(); $scanOk = $false
  if ($CardList) {
    foreach ($c in (Get-Content -LiteralPath $CardList -Raw -Encoding UTF8 | ConvertFrom-Json)) { if ($cards2[$c.no] -or $had.cards -contains $c.no) { continue }; $l = New-Object Collections.ArrayList; [void]$l.Add([pscustomobject]@{ no = $c.no; lot = $c.lot; file = (Join-Path $Root $c.file); name = (Split-Path $c.file -Leaf); card = $true; rank = 0; folder = ''; ready = (Join-Path $Ready ('cards\' + (Split-Path $c.file -Leaf) + '.jpg')) }); $jobs[$c.no] = $l }
  } else { $rej = @{}; foreach ($lot in Get-ChildItem -LiteralPath $Root -Directory | Where-Object { $_.Name -match 'LOT' } | Sort-Object Name) {
    $lotNames += $lot.Name
    foreach ($f in Get-ChildItem -LiteralPath $lot.FullName -Recurse -File | Where-Object { $_.Extension -match '^\.(jpe?g|png)$' }) {
      $card = $f.DirectoryName.Substring($lot.FullName.Length) -match 'SHADE'
      if ($card) { $m = [regex]::Match($f.Name, 'RC-?[A-Z]+\d*-\d+', 'IgnoreCase'); if (-not $m.Success) { $m = [regex]::Match($f.Directory.Name, 'RC-?[A-Z]+\d*-\d+', 'IgnoreCase') }; $no = $m.Value.ToUpper() }
      else { $no = ''; if ($f.Name -match $strict) { $no = $Matches[1].ToUpper() } }
      if (-not $no) { $odd++; continue }
      if ($f.DirectoryName.Substring($lot.FullName.Length) -match 'REJECT') { $rej[$no] = 1 + [int]$rej[$no]; continue }   # samples that are not going to the fair (folder 'REJECTED SAMPLE'): not added, listed in the folder report
      if (-not $card) { $seen.Add([pscustomobject]@{ no = $no; name = $f.Name; size = $f.Length; mtime = $f.LastWriteTimeUtc.ToString('yyyy-MM-ddTHH:mm:ssZ'); path = $f.FullName; lot = $lot.Name; card = [bool]$card; folder = $f.DirectoryName.Substring($lot.FullName.Length).Trim('').Split('')[0] }) }   # every file now in the folder, also the ones too new to send
      if ($f.LastWriteTime -ge $old -or $f.CreationTime -ge $old) { continue }
      if ($gone[$no]) { continue }   # removed in the portal: do not bring it back
      if ($card) { if ($cards[$no]) { continue }; $cards[$no] = 1 } else { if (-not $names[$no]) { $names[$no] = @{} }; if ($names[$no][$f.Name.ToLower()]) { continue }; $names[$no][$f.Name.ToLower()] = 1 }
      $r = 0; if ($f.Name -match '(?:\((\d+)\)|_(\d+)|-(\d))\.\w+$') { $r = [int]($Matches[1] + $Matches[2] + $Matches[3]) }; if ($f.Extension -eq '.jpeg') { $r += 1000 }; if ($card) { $r += 5000 }
      if (-not $jobs[$no]) { $jobs[$no] = New-Object Collections.ArrayList }
      [void]$jobs[$no].Add([pscustomobject]@{ no = $no; lot = $lot.Name; file = $f.FullName; name = $f.Name; card = [bool]$card; rank = $r; size = $f.Length; mtime = $f.LastWriteTimeUtc.ToString('yyyy-MM-ddTHH:mm:ssZ'); folder = $f.DirectoryName.Substring($lot.FullName.Length).Trim('\').Split('\')[0]; ready = (Join-Path $Ready "$($lot.Name)\$no\$($f.Name).jpg") })
    }
  }
  }
  # ---- the list of files that are in the folder now (24 Dec 2026): photos that left the folder are only HIDDEN in Fair Costing, a changed file is sent again as a new version ----
  # Safe: sent only when the whole scan finished without an error ($ErrorActionPreference = 'Stop' ends the run on any read error), every lot folder seen last time is still there,
  # and the file count is not below half of the last run. Otherwise nothing is sent and the reason is logged and shown to the admins.
  if (-not $CardList) {
    $stF = Join-Path $Dir 'files-state.json'; $st = $null; if (Test-Path -LiteralPath $stF) { try { $st = Get-Content -LiteralPath $stF -Raw | ConvertFrom-Json } catch { $st = $null } }
    $why = ''
    if ($lotNames.Count -eq 0) { $why = 'no lot folder was found' }
    elseif ($st -and (@($st.lots | Where-Object { $lotNames -notcontains $_ }).Count -gt 0)) { $why = 'a lot folder seen last time is missing' }
    elseif ($st -and $st.count -ge 20 -and $seen.Count -lt ($st.count * 0.5)) { $why = "only $($seen.Count) files now, was $($st.count) (less than half)" }
    if ($why) { Write-SyncLog "File list not sent: $why."; Send-Note "Folder sync did not compare the folder: $why." }
    else {
      try { Invoke-RestMethod -Method Post -Uri $Api -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes((@{ action = 'syncRejected'; sync_key = $key; items = @($rej.Keys | Sort-Object | ForEach-Object { @{ no = $_; n = $rej[$_] } }) } | ConvertTo-Json -Depth 4 -Compress))) -TimeoutSec 60 | Out-Null } catch { Write-SyncLog "Rejected list not sent: $($_.Exception.Message)" }
      $lines = $seen | Sort-Object no, name | ForEach-Object { "$($_.no)|$($_.name)|$($_.size)|$($_.mtime)" }
      $sha = [Security.Cryptography.SHA1]::Create(); $hash = [BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes(($lines -join "`n")))).Replace('-', '')
      $stale = (-not $st) -or ($st.hash -ne $hash) -or (((Get-Date) - [datetime]$st.at).TotalMinutes -gt 60)
      if ($stale) {
        $fb = @{ action = 'syncFiles'; sync_key = $key; complete = $true; lots = $lotNames; files = @($seen | ForEach-Object { @{ no = $_.no; name = $_.name; size = $_.size; mtime = $_.mtime } }) } | ConvertTo-Json -Depth 5 -Compress
        $fr = Invoke-RestMethod -Method Post -Uri $Api -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($fb)) -TimeoutSec 180
        if ($fr.skipped) { Write-SyncLog "File list refused by the server: $($fr.skipped)" }
        else {
          Write-SyncLog "File list: $($fr.removed) hidden, $($fr.restored) restored, $(@($fr.changed).Count) changed"
          foreach ($c in @($fr.changed)) { foreach ($x in @($seen | Where-Object { $_.no -eq $c.no -and $_.name -ieq $c.name } | Select-Object -First 1)) {
            if (-not $jobs[$x.no]) { $jobs[$x.no] = New-Object Collections.ArrayList }
            [void]$jobs[$x.no].Add([pscustomobject]@{ no = $x.no; lot = $x.lot; file = $x.path; name = $x.name; card = $false; rank = 0; replace = $true; size = $x.size; mtime = $x.mtime; folder = $x.folder; ready = (Join-Path $Ready "$($x.lot)\$($x.no)\v-$($x.name).jpg") }) } }
          @{ hash = $hash; at = (Get-Date).ToString('o'); count = $seen.Count; lots = $lotNames } | ConvertTo-Json | Set-Content -LiteralPath $stF -Encoding UTF8
        }
      }
    }
  }
  # the last photo of an article is usually its label / shade card: it is sent larger, so the writing can be read
  foreach ($no in @($jobs.Keys)) { $z = @($jobs[$no] | Sort-Object rank)[-1]; $z | Add-Member -NotePropertyName big -NotePropertyValue ($z.card -or $z.rank -gt 1) -Force }
  $total = ($jobs.Values | ForEach-Object { $_.Count } | Measure-Object -Sum).Sum; if (-not $total) { return }
  Write-SyncLog "$total new photos in $($jobs.Count) articles ($odd files without an article number)"
  # Two rounds: the first photo of every article, then all the others. Inside a round 5 articles go at the same time.
  $work = {
    param($list, $Api, $key, $Log, $Gate)
    Add-Type -AssemblyName System.Drawing
    foreach ($j in $list) {
      for ($try = 1; $try -le 3; $try++) {
        try {
          if (Test-Path -LiteralPath $j.ready) { $bytes = [IO.File]::ReadAllBytes($j.ready) }
          else {
            $raw = [IO.File]::ReadAllBytes($j.file)   # reading goes side by side, shrinking one at a time (big photos need a lot of memory)
            [Threading.Monitor]::Enter($Gate); try {
            $ms = New-Object IO.MemoryStream(, $raw); $im = [Drawing.Image]::FromStream($ms)
            if ($im.PropertyIdList -contains 274) { switch ($im.GetPropertyItem(274).Value[0]) { 3 { $im.RotateFlip('Rotate180FlipNone') } 6 { $im.RotateFlip('Rotate90FlipNone') } 8 { $im.RotateFlip('Rotate270FlipNone') } } }
            $max = 1280; if ($j.card -or $j.big) { $max = 2600 }; $s = [Math]::Min([double]1, [double]$max / [Math]::Max($im.Width, $im.Height)); $b = New-Object Drawing.Bitmap([int]($im.Width * $s), [int]($im.Height * $s))
            $g = [Drawing.Graphics]::FromImage($b); $g.InterpolationMode = 'HighQualityBicubic'; $g.Clear('White'); $g.DrawImage($im, 0, 0, $b.Width, $b.Height); $g.Dispose()
            $ep = New-Object Drawing.Imaging.EncoderParameters 1; $ep.Param[0] = New-Object Drawing.Imaging.EncoderParameter([Drawing.Imaging.Encoder]::Quality, 84L); $o = New-Object IO.MemoryStream
            $b.Save($o, ([Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }), $ep); $bytes = $o.ToArray()
            } finally { foreach ($d in $b, $im, $ms, $o) { if ($d) { $d.Dispose() } }; $b = $im = $ms = $o = $raw = $null; [GC]::Collect(); [Threading.Monitor]::Exit($Gate) }
          }
          $body = @{ action = 'syncAdd'; sync_key = $key; lot = $j.lot; no = $j.no; name = $j.name; card = $j.card; folder = $j.folder; size = $j.size; mtime = $j.mtime; replace = [bool]$j.replace; img = 'data:image/jpeg;base64,' + [Convert]::ToBase64String($bytes) } | ConvertTo-Json -Compress
          $r = Invoke-RestMethod -Method Post -Uri $Api -ContentType 'application/json' -Body $body -TimeoutSec 120
          if (-not $r.ok) { throw $r.error }
          if (Test-Path -LiteralPath $j.ready) { Remove-Item -LiteralPath $j.ready -Force }; "ok"; break
        } catch { if ($try -eq 3) { "FAILED $($j.name): $($_.Exception.Message)" } else { Start-Sleep -Seconds (3 * $try) } }
      }
    }
  }
  $gate = New-Object Object
  foreach ($round in 1, 2) {
    $pool = [RunspaceFactory]::CreateRunspacePool(1, 5); $pool.Open(); $run = @()
    foreach ($no in ($jobs.Keys | Sort-Object -Descending)) {
      $l = @($jobs[$no] | Sort-Object rank); if ($round -eq 1) { $l = @($l[0]) } else { $l = @($l | Select-Object -Skip 1) }; if (-not $l.Count) { continue }
      $ps = [PowerShell]::Create(); $ps.RunspacePool = $pool; [void]$ps.AddScript($work).AddArgument($l).AddArgument($Api).AddArgument($key).AddArgument($Log).AddArgument($gate); $run += [pscustomobject]@{ ps = $ps; h = $ps.BeginInvoke() }
    }
    $ok = 0; $bad = 0; foreach ($x in $run) { foreach ($m in $x.ps.EndInvoke($x.h)) { if ($m -eq 'ok') { $ok++; if ($ok % 25 -eq 0) { Write-SyncLog "round ${round}: $ok added" } } else { $bad++; Write-SyncLog $m } }; $x.ps.Dispose() }
    $pool.Close(); if ($run.Count) { Write-SyncLog "round $round finished: $ok added, $bad failed" }
  }
} catch { Write-SyncLog ('Stopped: ' + $_.Exception.Message) } finally { $mutex.ReleaseMutex() }
