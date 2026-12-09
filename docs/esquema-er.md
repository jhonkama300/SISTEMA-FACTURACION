# Diagrama ER - Backend Laravel (Fase 2)

Fuente: `docs/propuesta-esquema-mysql.sql` y migraciones en `backend/database/migrations`.

```mermaid
erDiagram
    USUARIOS ||--o{ VENTAS : vendedor
    USUARIOS ||--o{ CLIENTES : vendedor
    USUARIOS ||--o{ ENTREGAS : distribuidor
    USUARIOS ||--o{ NOTIFICACIONES : recibe
    USUARIOS ||--o{ MODEL_HAS_ROLES : tiene
    ROLES ||--o{ MODEL_HAS_ROLES : asigna
    ROLES ||--o{ ROLE_HAS_PERMISSIONS : concede
    PERMISSIONS ||--o{ ROLE_HAS_PERMISSIONS : incluido

    CATEGORIAS ||--o{ PRODUCTOS : clasifica
    CATEGORIAS ||--o{ PROVEEDORES : clasifica
    PROVEEDORES ||--o{ PRODUCTOS : suministra
    PROVEEDORES ||--o{ COMPRAS : recibe
    PROVEEDORES ||--o{ GASTOS : factura

    CLIENTES ||--o{ VENTAS : compra
    CLIENTES ||--o{ FACTURAS : factura
    CLIENTES ||--o{ ENTREGAS : recibe
    CLIENTES ||--o{ DEVOLUCIONES : devuelve

    VENTAS ||--o{ VENTA_ITEMS : contiene
    VENTAS ||--o| FACTURAS : genera
    VENTAS ||--o{ ENTREGAS : despacha
    PRODUCTOS ||--o{ VENTA_ITEMS : vendido

    FACTURAS ||--o{ FACTURA_ITEMS : contiene
    FACTURAS ||--o{ FACTURA_ABONOS : abona
    FACTURAS ||--o{ DEVOLUCIONES : origina
    PRODUCTOS ||--o{ FACTURA_ITEMS : facturado
    USUARIOS ||--o{ FACTURA_ABONOS : registra

    ENTREGAS ||--o{ ENTREGA_ITEMS : contiene
    ENTREGAS ||--o{ DEVOLUCIONES : origina
    PRODUCTOS ||--o{ ENTREGA_ITEMS : entregado

    DEVOLUCIONES ||--o{ DEVOLUCION_ITEMS : contiene
    PRODUCTOS ||--o{ DEVOLUCION_ITEMS : devuelto

    COMPRAS ||--o{ COMPRA_ITEMS : contiene
    COMPRAS ||--o{ GASTOS : crea
    PRODUCTOS ||--o{ COMPRA_ITEMS : comprado

    GASTOS ||--o{ GASTO_PAGOS : paga
    GASTOS ||--o{ GASTO_COMPROBANTES : adjunta
    USUARIOS ||--o{ GASTO_PAGOS : registra

    USUARIOS ||--o| LICENCIA_SERVIDOR : actualiza

    CONSECUTIVOS {
        string nombre PK
        bigint ultimo_valor
        tinyint padding
        string prefijo
    }

    CONFIGURACION {
        char id PK
        tinyint singleton
        json factura_config
    }

    AUDIT_LOGS {
        bigint id PK
        char usuario_id FK
        string table_name
        char record_id
        string action
        json before
        json after
    }
```

## Notas

- Las tablas hijas (`*_items`, `factura_abonos`, `gasto_pagos`, `gasto_comprobantes`) son la fuente de verdad.
- Los campos `*_snapshot` conservan el JSON original para reproducir el documento emitido.
- `consecutivos` reemplaza las secuencias/RPC de PostgreSQL.
- `model_has_roles` / `role_has_permissions` son propias de Spatie Permission.
