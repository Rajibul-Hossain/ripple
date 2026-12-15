try {
  [Console]::InputEncoding = [System.Text.Encoding]::UTF8
  [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
} catch {
  # Headless piped host without an attached console handle
}
$ErrorActionPreference = 'Stop'

Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType=WindowsRuntime]
$null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType=WindowsRuntime]
$null = [Windows.Storage.Streams.IRandomAccessStreamWithContentType, Windows.Storage.Streams, ContentType=WindowsRuntime]
$null = [Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType=WindowsRuntime]

$as_task_generic = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and
  $_.IsGenericMethod -and
  $_.GetParameters().Count -eq 1 -and
  $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
})[0]

function await_op($op, $result_type) {
  $task = $as_task_generic.MakeGenericMethod($result_type).Invoke($null, @($op))
  $task.Wait(-1) | Out-Null
  return $task.Result
}

$script:last_track_key = ''
$script:last_art = ''

function read_thumbnail($thumb_ref) {
  if ($null -eq $thumb_ref) { return '' }
  $stream = $null
  $reader = $null
  try {
    $stream = await_op ($thumb_ref.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
    if ($null -eq $stream -or $stream.Size -eq 0 -or $stream.Size -gt 350000) { return '' }
    $size = [uint32]$stream.Size
    $reader = [Windows.Storage.Streams.DataReader]::new($stream.GetInputStreamAt(0))
    $loaded = await_op ($reader.LoadAsync($size)) ([uint32])
    if ($loaded -eq 0) { return '' }
    $bytes = New-Object byte[] $loaded
    $reader.ReadBytes($bytes)
    $mime = if ($stream.ContentType) { $stream.ContentType } else { 'image/png' }
    return "data:$mime;base64," + [Convert]::ToBase64String($bytes)
  } catch {
    return ''
  } finally {
    try { if ($null -ne $reader) { $reader.Dispose() } } catch {}
    try { if ($null -ne $stream) { $stream.Dispose() } } catch {}
  }
}

function empty_state() {
  return @{
    active  = $false
    playing = $false
    title   = ''
    artist  = ''
    album   = ''
    app     = ''
    art     = ''
  }
}

function read_session_entry($session) {
  if ($null -eq $session) { return $null }
  try {
    $playback = $session.GetPlaybackInfo()
    $status = if ($null -ne $playback) { $playback.PlaybackStatus.ToString() } else { '' }
    $props = await_op ($session.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])

    $title = if ($null -ne $props -and $props.Title) { [string]$props.Title } else { '' }
    $artist = if ($null -ne $props -and $props.Artist) { [string]$props.Artist } else { '' }
    $album = if ($null -ne $props -and $props.AlbumTitle) { [string]$props.AlbumTitle } else { '' }
    $app = if ($session.SourceAppUserModelId) { [string]$session.SourceAppUserModelId } else { '' }

    if (-not $title -and -not $artist) { return $null }

    return @{
      session = $session
      playing = ($status -eq 'Playing')
      title   = $title
      artist  = $artist
      album   = $album
      app     = $app
      thumb   = if ($null -ne $props) { $props.Thumbnail } else { $null }
    }
  } catch {
    return $null
  }
}

function pick_session_entry($mgr) {
  $cur = $mgr.GetCurrentSession()
  $cur_entry = read_session_entry $cur
  if ($null -ne $cur_entry -and $cur_entry.playing) {
    return $cur_entry
  }

  $fallback = $cur_entry
  $all = $mgr.GetSessions()
  if ($null -ne $all) {
    foreach ($s in $all) {
      $entry = read_session_entry $s
      if ($null -eq $entry) { continue }
      if ($entry.playing) { return $entry }
      if ($null -eq $fallback) { $fallback = $entry }
    }
  }

  return $fallback
}

function read_state($mgr) {
  $entry = pick_session_entry $mgr
  if ($null -eq $entry) {
    $script:last_track_key = ''
    $script:last_art = ''
    return empty_state
  }

  $track_key = "$($entry.title)|$($entry.artist)|$($entry.album)"
  if ($track_key -ne $script:last_track_key) {
    $script:last_track_key = $track_key
    $script:last_art = read_thumbnail $entry.thumb
  }

  return @{
    active  = $true
    playing = $entry.playing
    title   = $entry.title
    artist  = $entry.artist
    album   = $entry.album
    app     = $entry.app
    art     = $script:last_art
  }
}

function send_json($obj) {
  [Console]::Out.WriteLine(($obj | ConvertTo-Json -Compress))
  [Console]::Out.Flush()
}

$mgr = await_op ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])

while ($true) {
  $cmd = [Console]::In.ReadLine()
  if ($null -eq $cmd) { break }
  $cmd = $cmd.Trim()
  if ($cmd -eq 'quit') { break }

  try {
    if ($cmd -in @('play_pause', 'next', 'prev')) {
      $target = pick_session_entry $mgr
      if ($null -ne $target -and $null -ne $target.session) {
        if ($cmd -eq 'play_pause') {
          $null = await_op ($target.session.TryTogglePlayPauseAsync()) ([bool])
          Start-Sleep -Milliseconds 60
        } elseif ($cmd -eq 'next') {
          $null = await_op ($target.session.TrySkipNextAsync()) ([bool])
          Start-Sleep -Milliseconds 80
        } elseif ($cmd -eq 'prev') {
          $null = await_op ($target.session.TrySkipPreviousAsync()) ([bool])
          Start-Sleep -Milliseconds 80
        }
      }
    }
    send_json (read_state $mgr)
  } catch {
    send_json (empty_state)
  }
}