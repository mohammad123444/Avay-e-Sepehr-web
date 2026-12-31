# دریافت موتور خواندن عکس (روی رایانه‌ای که اینترنت دارد، فقط یک بار)
Add-Type -AssemblyName System.Windows.Forms
function Say($text) { [void][Windows.Forms.MessageBox]::Show($text, 'آوای سپهر', 'OK', 'Information', 'Button1', 'RightAlign, RtlReading') }
try {
  $ErrorActionPreference = 'Stop'
  $ProgressPreference = 'SilentlyContinue'
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  $dir = Join-Path $PSScriptRoot 'ocr'
  [void](New-Item -ItemType Directory -Force $dir)
  $npm = 'https://cdn.jsdelivr.net/npm'
  $files = @(
    "$npm/tesseract.js@5.1.1/dist/tesseract.min.js",
    "$npm/tesseract.js@5.1.1/dist/worker.min.js",
    "$npm/tesseract.js-core@5.1.1/tesseract-core.wasm.js",
    "$npm/tesseract.js-core@5.1.1/tesseract-core-simd.wasm.js",
    "$npm/tesseract.js-core@5.1.1/tesseract-core-lstm.wasm.js",
    "$npm/tesseract.js-core@5.1.1/tesseract-core-simd-lstm.wasm.js",
    "$npm/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz"
  )
  foreach ($url in $files) {
    $name = $url.Split('/')[-1]
    Write-Host "Downloading $name ..."
    $out = Join-Path $dir $name
    Invoke-WebRequest $url -OutFile "$out.tmp" -UseBasicParsing
    Move-Item "$out.tmp" $out -Force
  }
  Say "دریافت شد.`n`nپوشهٔ ocr را در پوشهٔ برنامه روی رایانهٔ اصلی کپی کنید."
} catch {
  Say "دریافت انجام نشد. اینترنت را بررسی کنید.`n`n$_"
}
