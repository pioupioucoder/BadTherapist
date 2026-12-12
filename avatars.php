<?php
// avatars.php — renvoie UNIQUEMENT du JSON
ini_set('display_errors', '0');
error_reporting(0);
header('Content-Type: application/json; charset=utf-8');

$baseDir = __DIR__ . '/avatars/';
// null = tous les dossiers ; sinon liste blanche ex. ['evelyn','therapist']
$ONLY = null;
$avatars = [];

if (is_dir($baseDir)) {
    $items = @scandir($baseDir);
    if ($items) {
        $dirs = array_filter($items, function($item) use ($baseDir, $ONLY) {
            return $item !== '.' && $item !== '..' && $item !== '_shared'
                && ($ONLY === null || in_array($item, $ONLY))
                && @is_dir($baseDir . $item);
        });

        foreach ($dirs as $dir) {
            $path  = $baseDir . $dir . '/';
            $files = @scandir($path) ?: [];
            $model = null;
            $animations = [];

            foreach ($files as $file) {
                if (strtolower(pathinfo($file, PATHINFO_EXTENSION)) === 'fbx') {
                    if (strtolower(pathinfo($file, PATHINFO_FILENAME)) === strtolower($dir)) {
                        $model = $file;
                    } else {
                        $animations[] = $file;
                    }
                }
            }

            if ($model) {
                $avatars[$dir] = [
                    'model' => $model,
                    'animations' => $animations
                ];
            }
        }
    }
}

echo json_encode($avatars);