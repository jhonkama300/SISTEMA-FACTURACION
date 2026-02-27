# 🏗️ ARQUITECTURA DETALLADA - Aseocolombia

**Documento Técnico de Referencia**

---

## 📐 DIAGRAMAS DE ARQUITECTURA

### 1. Arquitectura de Capas

```
┌────────────────────────────────────────────────────────────┐
│                    PRESENTACIÓN (UI Layer)                  │
│  ┌──────────────────────────────────────────────────────┐  │
│  │ /app/dashboard/*  - Páginas principales              │  │
│  │ ├─ /clientes       - Gestión de clientes             │  │
│  │ ├─ /productos      - Catálogo de productos           │  │
│  │ ├─ /ventas         - Creación de ventas              │  │
│  │ ├─ /entregas       - Seguimiento de entregas         │  │
│  │ ├─ /facturas       - Documentos fiscales             │  │
│  │ ├─ /compras        - Compras a proveedores           │  │
│  │ ├─ /gastos         - Registro de gastos              │  │
│  │ ├─ /inventario     - Control de stock                │  │
│  │ ├─ /usuarios       - Gestión de usuarios             │  │
│  │ ├─ /reportes       - Análisis y reportes             │  │
│  │ ├─ /configuracion  - Configuración empresa           │  │
│  │ └─ /proveedores-categorias - Proveedores             │  │
│  └──────────────────────────────────────────────────────┘  │
│                        (Next.js 16)                         │
└────────────────────────────────────────────────────────────┘
                               ↓
┌────────────────────────────────────────────────────────────┐
│                   COMPONENTES (Component Layer)             │
│  ┌──────────────────────────────────────────────────────┐  │
│  │ UI Components                                        │  │
│  │ ├─ /components/ui/*  - shadcn/ui (60+ componentes)  │  │
│  │ │  ├─ button, card, dialog, table, form, etc.       │  │
│  │ │  └─ Construidos sobre Radix UI + Tailwind         │  │
│  │ ├─ /components/app-sidebar.tsx                      │  │
│  │ ├─ /components/theme-provider.tsx                   │  │
│  │ └─ /components/protected-route.tsx                  │  │
│  │                                                      │  │
│  │ Helpers & Utils                                     │  │
│  │ ├─ /lib/utils.ts   - cn() y utilidades             │  │
│  │ ├─ /lib/firebase.ts - Inicialización Firebase       │  │
│  │ └─ /hooks/*         - Custom React hooks            │  │
│  └──────────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────┘
                               ↓
┌────────────────────────────────────────────────────────────┐
│                   ESTADO & CONTEXTO (State Layer)           │
│  ┌──────────────────────────────────────────────────────┐  │
│  │ Context Providers                                    │  │
│  │ ├─ ThemeProvider (next-themes)                      │  │
│  │ │  └─ Maneja light/dark mode                        │  │
│  │ ├─ AuthProvider (/contexts/auth-context.tsx)        │  │
│  │ │  ├─ user: Usuario | null                         │  │
│  │ │  ├─ loading: boolean                             │  │
│  │ │  ├─ login(id, pass): Promise                     │  │
│  │ │  └─ logout(): void                               │  │
│  │ └─ CompanyConfigProvider                            │  │
│  │    └─ config: EmpresaConfig | null                 │  │
│  └──────────────────────────────────────────────────────┘  │
│                      (React Context API)                    │
└────────────────────────────────────────────────────────────┘
                               ↓
┌────────────────────────────────────────────────────────────┐
│                  DATOS & PERSISTENCIA (Data Layer)          │
│  ┌──────────────────────────────────────────────────────┐  │
│  │ Firebase Services                                    │  │
│  │ ├─ Firestore Database (NoSQL)                       │  │
│  │ │  └─ 8 colecciones + documentos                   │  │
│  │ ├─ Cloud Storage (file uploads)                     │  │
│  │ ├─ Authentication (custom + Firebase)               │  │
│  │ └─ Analytics (Vercel)                               │  │
│  └──────────────────────────────────────────────────────┘  │
│                   (firebase/firestore SDK)                  │
└────────────────────────────────────────────────────────────┘
```

### 2. Flujo de Datos en Ventas (Caso Complejo)

```
PÁGINA DE VENTAS (/dashboard/ventas)
    │
    ├─→ useEffect() se ejecuta al montar
    │   ├─ getDocs(collection(db, "clientes"))
    │   ├─ getDocs(collection(db, "productos"))
    │   ├─ getDocs(collection(db, "usuarios")) [para vendedores/distribuidores]
    │   └─ setClientes(), setProductos(), setVendedores()
    │
    ├─→ Usuario selecciona CLIENTE
    │   └─ setClienteSeleccionado(cliente)
    │
    ├─→ Usuario AGREGA PRODUCTO (línea 250+)
    │   ├─ Selecciona producto de combobox
    │   ├─ Ingresa cantidad y precio
    │   ├─ Sistema CALCULA:
    │   │  ├─ precioUnitario (de producto)
    │   │  ├─ descuentoBruto (cantidad × descuentoPorcentaje)
    │   │  └─ subtotal = (cantidad × precioUnitario) - descuentoBruto
    │   └─ setItems([...items, newItem])
    │
    ├─→ Usuario INGRESA DESCUENTO GLOBAL
    │   └─ setDescuentoGlobal(valor)
    │
    ├─→ SISTEMA RECALCULA TOTALES
    │   └─ useMemo() calcula:
    │      ├─ subtotalTotal = SUM(items.subtotal)
    │      ├─ descuentoTotalGlobal = (subtotalTotal × descuentoGlobal) / 100
    │      └─ total = subtotalTotal - descuentoTotalGlobal
    │
    ├─→ Usuario CONFIRMA VENTA
    │   └─ Abre confirmVentaDialog
    │
    └─→ Sistema REGISTRA VENTA (línea 391+)
        │
        ├─ VALIDA:
        │  ├─ Hay cliente seleccionado ✓
        │  ├─ Hay items ✓
        │  ├─ Hay vendedor seleccionado ✓
        │  └─ Hay distribuidor seleccionado ✓
        │
        └─ CREA EN FIRESTORE (en paralelo):
           │
           ├─ 1️⃣ VENTA
           │   await addDoc(collection(db, "ventas"), {
           │     clienteId: cliente.id,
           │     vendedorId: vendedor.id,
           │     fecha: Timestamp.now(),
           │     items: [
           │       {productoId, cantidad, precio}
           │     ],
           │     subtotal: totalCalculado,
           │     descuentoTotal: descuentoCalculado,
           │     total: totalFinal,
           │     estado: "completada",
           │     noAfectaInventario: boolean
           │   })
           │   → ventaRef = {id: "abc123"}
           │
           ├─ 2️⃣ FACTURA
           │   await addDoc(collection(db, "facturas"), {
           │     ventaId: ventaRef.id,
           │     numero: generarNumeroFactura(),
           │     fecha: Timestamp.now(),
           │     cliente: {...cliente},  // DATOS COPIADOS ⚠️
           │     items: [...items],
           │     total: total
           │   })
           │
           ├─ 3️⃣ ENTREGA
           │   await addDoc(collection(db, "entregas"), {
           │     ventaId: ventaRef.id,
           │     clienteId: cliente.id,
           │     clienteNombre: cliente.nombre,          // ❌ REPETIDO
           │     clienteDireccion: cliente.direccion,    // ❌ REPETIDO
           │     clienteTelefono: cliente.telefono,      // ❌ REPETIDO
           │     productos: items,
           │     total: total,
           │     estado: "Pendiente",
           │     fechaCreacion: Timestamp.now(),
           │     distribuidorId: distribuidor.id,
           │     distribuidorNombre: distribuidor.nombre // ❌ REPETIDO
           │   })
           │
           ├─ 4️⃣ ACTUALIZAR STOCK
           │   items.forEach(item => {
           │     if (!noAfectaInventario) {
           │       updateDoc(
           │         doc(db, "productos", item.producto.id),
           │         {stock: item.producto.stock - item.cantidad}
           │       )
           │     }
           │   })
           │
           ├─ 5️⃣ ACTUALIZAR CONFIG EMPRESA
           │   updateDoc(configDoc, {
           │     totalVentas: totalVentas + total,
           │     ultimaVenta: Timestamp.now()
           │   })
           │
           └─ MUESTRA ÉXITO
              setVentaExitosa(true)
              toast({title: "Éxito", description: "Venta registrada"})
```

### 3. Estructura de Colecciones Firestore

```
aseocolombia-76789 (Base de Datos)
│
├─ 📦 usuarios (Colección)
│  └─ {userDoc}
│     ├─ id: string (UUID)
│     ├─ identificacion: string (Cédula)
│     ├─ nombre: string
│     ├─ email: string
│     ├─ telefono: string
│     ├─ rol: "Administrador" | "Vendedor" | "Distribuidor"
│     ├─ estado: "Activo" | "Inactivo"
│     ├─ password: string (⚠️ TEXTO PLANO)
│     ├─ ultimoAcceso: string (formatted)
│     └─ foto?: string (URL)
│
├─ 👥 clientes (Colección)
│  └─ {clienteDoc}
│     ├─ id: string
│     ├─ codigo: string
│     ├─ poblacion: string
│     ├─ nombre: string
│     ├─ negocio: string (Tipo de negocio)
│     ├─ direccion: string
│     ├─ telefono: string
│     ├─ nit: string
│     ├─ vendedor: string (Nombre)
│     ├─ vendedorId: string (UUID)
│     ├─ estado: "activo" | "inactivo"
│     └─ createdAt: Timestamp
│
├─ 📦 productos (Colección)
│  └─ {productoDoc}
│     ├─ id: string
│     ├─ codigo: string
│     ├─ nombre: string
│     ├─ descripcion: string
│     ├─ precioVenta: number
│     ├─ precioCompra: number
│     ├─ stock: number
│     ├─ categoria: string
│     ├─ estado: "activo" | "inactivo"
│     └─ createdAt: Timestamp
│
├─ 💰 ventas (Colección) - IMPORTANTE
│  └─ {ventaDoc}
│     ├─ id: string
│     ├─ clienteId: string
│     ├─ vendedorId: string
│     ├─ fecha: Timestamp
│     ├─ items: [
│     │   {
│     │     productoId: string,
│     │     cantidad: number,
│     │     precioUnitario: number
│     │   }
│     │ ]
│     ├─ subtotal: number
│     ├─ descuentoTotal: number
│     ├─ total: number
│     ├─ estado: "completada" | "pendiente" | "anulada"
│     ├─ noAfectaInventario: boolean
│     └─ createdAt: Timestamp
│
├─ 📄 facturas (Colección)
│  └─ {facturaDoc}
│     ├─ id: string
│     ├─ ventaId: string
│     ├─ numero: string (Número de factura)
│     ├─ fecha: Timestamp
│     ├─ cliente: {...} (⚠️ DATOS COPIADOS)
│     ├─ items: [...]
│     ├─ total: number
│     └─ estado: "activa" | "anulada"
│
├─ 🚚 entregas (Colección) - PROBLEMÁTICA ⚠️
│  └─ {entregaDoc}
│     ├─ id: string
│     ├─ ventaId: string
│     ├─ clienteId: string
│     ├─ clienteNombre: string (⚠️ REPETIDO)
│     ├─ clienteDireccion: string (⚠️ REPETIDO)
│     ├─ clienteTelefono: string (⚠️ REPETIDO)
│     ├─ clienteNegocio: string (⚠️ REPETIDO)
│     ├─ productos: [{nombre, codigo, cantidad, precioUnitario}]
│     ├─ total: number
│     ├─ estado: "Pendiente" | "Entregada" | "Cancelada"
│     ├─ fechaCreacion: Timestamp
│     ├─ fechaEntrega?: Timestamp
│     ├─ horaEntrega?: string
│     ├─ distribuidorId: string (FILTRO PRINCIPAL)
│     ├─ distribuidorNombre: string (⚠️ REPETIDO)
│     ├─ descripcion?: string
│     └─ motivoCancelacion?: string
│
├─ 🛍️ compras (Colección)
│  └─ {compraDoc}
│     ├─ id: string
│     ├─ proveedorId: string
│     ├─ fecha: Timestamp
│     ├─ items: [...]
│     ├─ total: number
│     └─ estado: string
│
├─ 💸 gastos (Colección)
│  └─ {gastoDoc}
│     ├─ id: string
│     ├─ categoria: string
│     ├─ descripcion: string
│     ├─ monto: number
│     ├─ fecha: Timestamp
│     └─ usuario: string
│
└─ ⚙️ configuracion (Colección)
   └─ {configDoc} (Un documento por empresa)
      ├─ nombre: string
      ├─ nit: string
      ├─ direccion: string
      ├─ telefono: string
      ├─ email: string
      ├─ logo: string (URL)
      ├─ totalVentas: number
      ├─ ultimaVenta: Timestamp
      └─ configuracionAdicional: {...}
```

### 4. Árbol de Componentes React

```
RootLayout
├─ ThemeProvider
│  └─ AuthProvider
│     └─ CompanyConfigProvider
│        └─ {children}
│           │
│           ├─ LoginPage (/)
│           │  ├─ LoginForm
│           │  └─ useAuth (login)
│           │
│           └─ DashboardLayout (/dashboard/*)
│              ├─ ProtectedRoute (wrapper)
│              ├─ AppSidebar
│              │  ├─ NavigationContent
│              │  │  ├─ Logo
│              │  │  ├─ ThemeToggle
│              │  │  ├─ UserInfo
│              │  │  ├─ NavMenu (items filtrados)
│              │  │  └─ LogoutButton
│              │  └─ MobileSheet (Drawer en mobile)
│              │
│              └─ main
│                 └─ {PageComponent}
│                    ├─ PageHeader (título)
│                    ├─ SearchBar (si existe)
│                    ├─ FilterControls (si existe)
│                    ├─ DataTable / Grid / Form
│                    ├─ Dialog (crear/editar)
│                    └─ AlertDialog (confirmar)
│
│ EJEMPLOS DE PÁGINAS:
│ ├─ /dashboard/ventas/page.tsx
│ │  ├─ ClienteSelector (Combobox)
│ │  ├─ ProductoSelector (Combobox)
│ │  ├─ ItemsTable
│ │  ├─ CalculationPanel
│ │  ├─ ConfirmDialog
│ │  └─ SuccessModal
│ │
│ ├─ /dashboard/entregas/page.tsx
│ │  ├─ SearchBar
│ │  ├─ EstadoFilter
│ │  ├─ EntregasTable
│ │  ├─ DetailModal
│ │  └─ CancelConfirmDialog
│ │
│ ├─ /dashboard/clientes/page.tsx
│ │  ├─ SearchBar
│ │  ├─ VendedorFilter
│ │  ├─ ClientesTable
│ │  ├─ Pagination
│ │  ├─ ClienteFormDialog
│ │  └─ DeleteConfirmDialog
│ │
│ └─ /dashboard/usuarios/page.tsx
│    ├─ SearchBar
│    ├─ UsuariosTable
│    ├─ CreateUserDialog
│    └─ EditUserDialog
```

### 5. Flujo de Autenticación Detallado

```
ACCESO A LA APLICACIÓN
    ↓
1. AuthProvider se monta
   ├─ useEffect() en el contexto
   ├─ Intenta leer localStorage.getItem("currentUser")
   ├─ Si existe: JSON.parse() y setUser()
   └─ Si no existe: user = null
    ↓
2. Usuario ve página de login (/)
   ├─ Si autenticado: redirect a /dashboard
   └─ Si no: muestra LoginForm
    ↓
3. Usuario INGRESA CREDENCIALES
   ├─ Campo: identificacion (número de cédula)
   └─ Campo: password (contraseña)
    ↓
4. Usuario PRESIONA "Iniciar Sesión"
   └─ Llama: useAuth().login(identificacion, password)
    ↓
5. AuthContext.login() - LINEA 57
   │
   ├─ VALIDA inputs
   ├─ setLoading(true)
   │
   ├─ QUERY FIRESTORE - LINEA 68
   │  const q = query(
   │    usersRef,
   │    where("identificacion", "==", identificacion)
   │  )
   │  const querySnapshot = await getDocs(q)
   │
   ├─ VERIFICA RESULTADO
   │  if (querySnapshot.empty) {
   │    return {success: false, error: "Usuario no encontrado"}
   │  }
   │
   ├─ OBTIENE USUARIO
   │  const userDoc = querySnapshot.docs[0]
   │  const userData = userDoc.data()
   │
   ├─ VALIDA CONTRASEÑA - LINEA 77 ⚠️ CRÍTICO
   │  if (userData.password !== password) {
   │    return {success: false, error: "Contraseña incorrecta"}
   │  }
   │  // ❌ COMPARACIÓN EN TEXTO PLANO
   │
   ├─ VALIDA ESTADO
   │  if (userData.estado !== "Activo") {
   │    return {success: false, error: "Usuario inactivo"}
   │  }
   │
   ├─ ACTUALIZA ultimoAcceso - LINEA 85
   │  const ultimoAcceso = "24 de febrero de 2026 a las 10:30:15 a.m. UTC-5"
   │  await updateDoc(userRef, {ultimoAcceso})
   │
   ├─ PREPARA USUARIO PARA GUARDAR - LINEA 96
   │  const loggedInUser: Usuario = {
   │    id: userDoc.id,
   │    ...userData,
   │    ultimoAcceso
   │  }
   │  delete loggedInUser.password  // ✅ NO guarda contraseña
   │
   ├─ GUARDA EN ESTADO
   │  setUser(loggedInUser)
   │
   ├─ GUARDA EN localStorage
   │  localStorage.setItem("currentUser", JSON.stringify(loggedInUser))
   │
   └─ RETORNA RESULTADO
      return {success: true}
    ↓
6. LOGIN EXITOSO
   ├─ Usuario es redirigido a /dashboard
   ├─ ProtectedRoute valida: user !== null ✓
   ├─ AppSidebar muestra nombre de usuario
   ├─ Se carga dashboard principal
   └─ Usuario puede acceder a rutas según su rol
    ↓
7. ACCESO A RUTAS PROTEGIDAS
   ├─ AppSidebar filtra menú según rol
   ├─ ProtectedRoute valida access
   ├─ Si no tiene permiso: redirect a /dashboard
   └─ Si tiene: carga página
    ↓
8. LOGOUT
   ├─ Usuario presiona "Cerrar Sesión"
   ├─ Abre ConfirmDialog
   ├─ Si confirma:
   │  ├─ useAuth().logout()
   │  ├─ setUser(null)
   │  ├─ localStorage.removeItem("currentUser")
   │  └─ Redirige a /
   └─ Si cancela: cierra dialog
```

---

## 🔄 PATRONES Y CONVENCIONES

### Naming Conventions

```typescript
// Componentes
export function ClienteForm() {}              // PascalCase
export default function ClientesPage() {}    // PascalCase

// Variables/Functions
const clienteSeleccionado = null              // camelCase
const handleClienteChange = () => {}          // camelCase con prefijo handle
const fetchClientes = async () => {}          // camelCase con prefijo fetch

// Constants
const ESTADO_ENTREGA = {                      // SCREAMING_SNAKE_CASE
  PENDIENTE: "Pendiente",
  ENTREGADA: "Entregada"
}

// Types/Interfaces
interface Cliente {}                          // PascalCase + I-prefix en algunos casos
type UserRole = "Admin" | "Vendedor"          // PascalCase
```

### Patrones de Datos

```typescript
// Firestore Document Pattern
interface Documento {
  id: string                      // Firestore auto-genera
  createdAt: Timestamp            // Marca de tiempo de creación
  updatedAt?: Timestamp           // Opcional: última actualización
  createdBy?: string              // Quién creó (userId)
  estado: string                  // Estado del documento
}

// Ejemplo: Cliente
{
  id: "abc123",
  codigo: "CLI001",
  nombre: "Tienda Central",
  email: "tienda@example.com",
  vendedorId: "vendedor123",
  estado: "activo",
  createdAt: Timestamp.now(),
  updatedAt: Timestamp.now()
}
```

### Manejo de Errores

```typescript
// Patrón usado en el proyecto
try {
  setLoading(true)
  
  // Lógica aquí
  const resultado = await operacion()
  
  setData(resultado)
  toast({
    title: "Éxito",
    description: "Operación completada"
  })
} catch (error) {
  console.error("Error:", error)
  toast({
    title: "Error",
    description: "Hubo un problema",
    variant: "destructive"
  })
} finally {
  setLoading(false)
}
```

---

## 📊 ESTADÍSTICAS DEL PROYECTO

| Categoría | Cantidad |
|-----------|----------|
| **Líneas de código** | ~15,000 |
| **Archivos TypeScript/TSX** | ~50 |
| **Componentes UI (shadcn)** | 60+ |
| **Colecciones Firestore** | 8 |
| **Páginas de dashboard** | 11 |
| **Dependencias principales** | 25+ |
| **Dependencias totales** | 100+ (con sub-deps) |

---

## 🔧 CONFIGURACIÓN TÉCNICA

### Environment Variables (Necesarias)

```bash
# Firebase
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=

# Analytics (Vercel)
# (Se configura automáticamente)
```

### Build & Deploy

```bash
# Desarrollo
npm run dev              # http://localhost:3000

# Producción
npm run build            # Compila el proyecto
npm run start            # Inicia servidor de producción
npm run lint             # Ejecuta ESLint

# Firebase Hosting (opcional)
firebase deploy          # Despliega a Firebase
```

---

## 📝 CONCLUSIÓN DE ARQUITECTURA

El proyecto tiene una arquitectura **sólida y escalable**:

✅ **Fortalezas**:
- Separación clara de capas
- Uso de Context API para estado
- Componentes reutilizables (shadcn)
- Estructura de carpetas lógica

❌ **Debilidades**:
- Sin seguridad en servidor (Cloud Functions)
- Sin validación en servidor (Firestore Rules)
- Datos desnormalizados
- Sin índices optimizados

**Próximo paso**: Implementar mejoras de seguridad (Ver ANALISIS_PROFUNDO.md)
