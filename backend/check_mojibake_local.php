<?php
require __DIR__.'/vendor/autoload.php';
$app = require_once __DIR__.'/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

$tables = ['productos','clientes','facturas','ventas','entregas','devoluciones','notificaciones','configuracion','usuarios','proveedores','categorias'];
$textCols = ['nombre','descripcion','categoria','proveedor','negocio','direccion','poblacion','vendedor','cliente_nombre','cliente_poblacion','cliente_direccion','distribuidor_nombre','nombre_cliente','razon_social','motivo','titulo','mensaje','empresa','contacto'];

foreach ($tables as $t) {
    if (!Schema::hasTable($t)) continue;
    $cols = array_intersect($textCols, Schema::getColumnListing($t));
    if (empty($cols)) continue;
    $bad = 0; $total = 0; $sample = '';
    foreach (DB::table($t)->select(array_merge(['id'], $cols))->get() as $r) {
        $total++;
        foreach ($cols as $c) {
            $v = $r->{$c} ?? '';
            if ($v === '' || !is_string($v)) continue;
            $cleaned = preg_replace('/[áéíóúñüÁÉÍÓÚÑÜ¡¿°·±ªº½¼¾×÷–—«»“”‘’…€®©™]/u', '', $v);
            if (preg_match('/[^\x00-\x7F]/', $cleaned)) {
                $bad++;
                if ($sample === '') $sample = $t.'#'.$r->id.'.'.$c.' = '.mb_substr($v, 0, 60);
                break;
            }
        }
    }
    echo $t.': '.$bad.'/'.$total.($sample ? '  | sample: '.$sample : '').PHP_EOL;
}
