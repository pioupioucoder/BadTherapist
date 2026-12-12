<?php
// Liste les images du dossier images/album/ (lu par objects/tv.js à chaque ouverture du livre « Album »).
// Ajoute une image dans le dossier : elle apparaît dans le livre, rien d'autre à faire.
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
$dir = __DIR__ . '/images/album';
$out = array();
if (is_dir($dir)) {
    $files = scandir($dir);
    natcasesort($files);
    foreach ($files as $f) {
        if (preg_match('/\.(png|jpe?g|gif|webp|avif|bmp)$/i', $f) && is_file($dir . '/' . $f)) $out[] = 'images/album/' . $f;
    }
}
echo json_encode(array('images' => array_values($out)), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
