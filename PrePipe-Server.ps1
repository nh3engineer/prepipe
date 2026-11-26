# Liefert PrePipe lokal unter http://localhost:8765 aus (nötig für die Google-Drive-Anmeldung).
# Nur von diesem Rechner erreichbar. Beenden: http://localhost:8765/stop aufrufen oder abmelden.
$port = 8765
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$file = Join-Path $root 'dist\PrePipe.html'
if (!(Test-Path $file)) { $file = Join-Path $root 'PrePipe.html' }
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$port/")
try { $listener.Start() } catch { exit }   # läuft bereits
while ($listener.IsListening) {
  $ctx = $listener.GetContext()
  try {
    if ($ctx.Request.Url.AbsolutePath -eq '/stop') { $ctx.Response.Close(); break }
    $bytes = [System.IO.File]::ReadAllBytes($file)
    $ctx.Response.ContentType = 'text/html; charset=utf-8'
    $ctx.Response.Headers.Add('Cache-Control', 'no-store')
    $ctx.Response.ContentLength64 = $bytes.Length
    $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
    $ctx.Response.Close()
  } catch { }
}
$listener.Stop()
