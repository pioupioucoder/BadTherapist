<?php
// Liste les mp3 du dossier audio/GirlPiano/ (utilisé par la boîte à musique de l'étage 7, places/floor7.js)
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
$dir = __DIR__ . '/audio/GirlPiano';
$out = [];
if (is_dir($dir)) {
    $files = scandir($dir);
    foreach ($files as $f) {
        if (preg_match('/\.mp3$/i', $f)) {
            $out[] = 'audio/GirlPiano/' . rawurlencode($f);
        }
    }
}
echo json_encode($out, JSON_UNESCAPED_SLASHES);
