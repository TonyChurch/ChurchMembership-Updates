<#
    تحويل صفحات ملف PDF إلى صور PNG بقارئ ويندوز المدمج (بلا إنترنت)، لتُطبع مستندات PDF داخل «ملف التسوية».
    يكتب p1.png و p2.png ... في المجلد المطلوب.
#>
param([Parameter(Mandatory = $true)][string]$Path, [Parameter(Mandatory = $true)][string]$Folder, [int]$MaxPages = 30)
$ErrorActionPreference = 'Stop'
try {
    Add-Type -AssemblyName System.Runtime.WindowsRuntime
    $null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
    $null = [Windows.Storage.StorageFolder, Windows.Storage, ContentType = WindowsRuntime]
    $null = [Windows.Data.Pdf.PdfDocument, Windows.Data.Pdf, ContentType = WindowsRuntime]
    $methods = [System.WindowsRuntimeSystemExtensions].GetMethods()
    $asTaskOf = $methods | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
    $asTaskAction = $methods | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction' } | Select-Object -First 1
    function Await($operation, [Type]$type) { $task = $asTaskOf.MakeGenericMethod($type).Invoke($null, @($operation)); $task.Wait(-1) | Out-Null; $task.Result }
    function AwaitAction($action) { $task = $asTaskAction.Invoke($null, @($action)); $task.Wait(-1) | Out-Null }

    $file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync((Resolve-Path $Path).Path)) ([Windows.Storage.StorageFile])
    $pdf = Await ([Windows.Data.Pdf.PdfDocument]::LoadFromFileAsync($file)) ([Windows.Data.Pdf.PdfDocument])
    $target = Await ([Windows.Storage.StorageFolder]::GetFolderFromPathAsync((Resolve-Path $Folder).Path)) ([Windows.Storage.StorageFolder])
    for ($i = 0; $i -lt [Math]::Min($pdf.PageCount, $MaxPages); $i++) {
        $page = $pdf.GetPage($i)
        $out = Await ($target.CreateFileAsync("p$($i + 1).png", [Windows.Storage.CreationCollisionOption]::ReplaceExisting)) ([Windows.Storage.StorageFile])
        $stream = Await ($out.OpenAsync([Windows.Storage.FileAccessMode]::ReadWrite)) ([Windows.Storage.Streams.IRandomAccessStream])
        try {
            $options = New-Object Windows.Data.Pdf.PdfPageRenderOptions
            $options.DestinationWidth = [uint32]1600
            AwaitAction ($page.RenderToStreamAsync($stream, $options))
        }
        finally { $stream.Dispose(); $page.Dispose() }
    }
    exit 0
}
catch { [Console]::Error.Write($_.Exception.Message); exit 1 }
