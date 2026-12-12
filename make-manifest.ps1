# make-manifest.ps1 : regenere assets-manifest.json SANS PHP (meme format et memes regles que assets.php).
# Utilite : en ligne (GitHub Pages) il n'y a pas de PHP, la tele et le loader lisent assets-manifest.json.
# Les noms de fichiers avec des caracteres speciaux (lettres en gras Unicode, emojis, etc.) passent mal par PHP sous Windows,
# alors que PowerShell les gere bien.
#
# Utilisation (dans le dossier du jeu, par ex. C:\xampp\htdocs\projet\Illusion) :
#     powershell -ExecutionPolicy Bypass -File make-manifest.ps1
# Puis :  git add -A  /  git commit -m "manifest"  /  git push

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$rootFull = (Resolve-Path -LiteralPath $root).Path.TrimEnd('\')

$skipDirs  = @('.git', 'node_modules', '.vscode', '.idea', 'backup', 'backups', 'save', 'saves', 'notes')
$skipExt   = @('php', 'ps1', 'bat', 'md', 'psd', 'blend', 'blend1', 'zip', 'rar', '7z', 'bak', 'log', 'tmp', 'map', 'sh', 'sql', 'ini')
$skipFiles = @('assets-manifest.json', '.gitignore')

$items = New-Object System.Collections.Generic.List[object]

Get-ChildItem -LiteralPath $rootFull -Recurse -File -Force | ForEach-Object {
    $rel = $_.FullName.Substring($rootFull.Length + 1).Replace('\', '/')
    $parts = $rel.Split('/')
    # dossiers ignores (n'importe quel niveau)
    for ($i = 0; $i -lt $parts.Length - 1; $i++) {
        if ($skipDirs -contains $parts[$i].ToLower()) { return }
    }
    if ($skipFiles -contains $_.Name) { return }
    $ext = $_.Extension.TrimStart('.').ToLower()
    if ($skipExt -contains $ext) { return }
    $items.Add([pscustomobject]@{ path = $rel; size = [int64]$_.Length })
}

$sorted = @($items | Sort-Object -Property path)
$out = [ordered]@{ count = $sorted.Count; files = $sorted }
$json = $out | ConvertTo-Json -Depth 4 -Compress

# UTF-8 SANS BOM (sinon le navigateur peut refuser de lire le JSON)
$target = Join-Path $rootFull 'assets-manifest.json'
[System.IO.File]::WriteAllText($target, $json, (New-Object System.Text.UTF8Encoding($false)))

Write-Host ("OK : " + $sorted.Count + " fichiers ecrits dans assets-manifest.json")
$vid = @($sorted | Where-Object { $_.path -like 'videos/*' -and $_.path -match '\.(mp4|webm|ogv|mov|m4v)$' })
$disks = $vid | ForEach-Object { ($_.path -split '/')[1] } | Sort-Object -Unique
Write-Host ("Disquettes trouvees : " + ($disks -join ' | '))
