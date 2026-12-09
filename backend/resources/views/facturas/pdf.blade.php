<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <title>{{ $factura->no_factura }}</title>
    <style>
        body { font-family: DejaVu Sans, sans-serif; font-size: 11px; color: #1f2937; }
        .header { border-bottom: 2px solid #1f2937; padding-bottom: 8px; margin-bottom: 12px; }
        .header h1 { font-size: 18px; margin: 0; }
        .meta { width: 100%; margin-bottom: 12px; }
        .meta td { padding: 2px 4px; vertical-align: top; }
        table.items { width: 100%; border-collapse: collapse; margin-top: 10px; }
        table.items th { background: #1f2937; color: #fff; padding: 5px 6px; text-align: left; font-size: 10px; }
        table.items td { border-bottom: 1px solid #d1d5db; padding: 5px 6px; }
        .totals { margin-top: 14px; width: 45%; margin-left: auto; }
        .totals td { padding: 3px 6px; }
        .totals .grand { font-weight: bold; border-top: 1px solid #1f2937; }
        .anulada { color: #b91c1c; font-weight: bold; font-size: 14px; }
    </style>
</head>
<body>
    <div class="header">
        <h1>{{ config('app.name') }}</h1>
        <div>Factura {{ $factura->no_factura }}</div>
    </div>

    @if ($factura->anulada)
        <p class="anulada">FACTURA ANULADA{{ $factura->motivo_anulacion ? ' — '.$factura->motivo_anulacion : '' }}</p>
    @endif

    <table class="meta">
        <tr>
            <td><strong>Cliente:</strong> {{ $factura->nombre_cliente }}</td>
            <td><strong>Fecha:</strong> {{ $factura->fecha?->format('Y-m-d') }}</td>
        </tr>
        <tr>
            <td><strong>Razón social:</strong> {{ $factura->razon_social }}</td>
            <td><strong>NIT:</strong> {{ $factura->nit }}</td>
        </tr>
        <tr>
            <td><strong>Población:</strong> {{ $factura->poblacion }}</td>
            <td><strong>Teléfono:</strong> {{ $factura->telefono }}</td>
        </tr>
        <tr>
            <td><strong>Vendedor:</strong> {{ $factura->vendedor }}</td>
            <td><strong>Condición:</strong> {{ $factura->condicion_pago }} — {{ $factura->metodo_pago }}</td>
        </tr>
    </table>

    <table class="items">
        <thead>
            <tr>
                <th>Código</th>
                <th>Descripción</th>
                <th>Cant.</th>
                <th>Vr. Unitario</th>
                <th>Desc.</th>
                <th>Subtotal</th>
            </tr>
        </thead>
        <tbody>
            @forelse ($factura->items as $item)
                <tr>
                    <td>{{ $item->codigo }}</td>
                    <td>{{ $item->nombre }}</td>
                    <td>{{ $item->cantidad }}</td>
                    <td>{{ number_format((float) $item->precio_unitario, 2) }}</td>
                    <td>{{ (float) $item->descuento_porcentaje }}%</td>
                    <td>{{ number_format((float) $item->subtotal, 2) }}</td>
                </tr>
            @empty
                <tr><td colspan="6">Sin productos registrados.</td></tr>
            @endforelse
        </tbody>
    </table>

    <table class="totals">
        <tr><td>Subtotal:</td><td align="right">{{ number_format((float) $factura->subtotal, 2) }}</td></tr>
        <tr><td>Descuentos:</td><td align="right">{{ number_format((float) $factura->descuento_total, 2) }}</td></tr>
        <tr><td>IVA:</td><td align="right">{{ number_format((float) $factura->iva, 2) }}</td></tr>
        <tr class="grand"><td>Total:</td><td align="right">{{ number_format((float) $factura->total, 2) }}</td></tr>
        <tr><td>Abono:</td><td align="right">{{ number_format((float) $factura->abono, 2) }}</td></tr>
        <tr><td>Saldo:</td><td align="right">{{ number_format((float) $factura->total - (float) $factura->abono, 2) }}</td></tr>
    </table>
</body>
</html>
