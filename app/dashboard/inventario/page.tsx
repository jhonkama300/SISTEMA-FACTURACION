"use client"

import { ProtectedRoute } from "@/components/protected-route"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

import React, { useState, useCallback, useEffect } from "react"
import Link from "next/link"
import { collection, addDoc, updateDoc, deleteDoc, doc, getDocs, onSnapshot, Timestamp, getDoc } from "firebase/firestore"
import { db, getDb } from "@/lib/firebase"
import { useAuth } from "@/contexts/auth-context"
import { useToast } from "@/hooks/use-toast"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import {
  Search,
  Edit,
  Trash2,
  MoreHorizontal,
  AlertTriangle,
  CheckCircle2,
  Plus,
  Upload,
  X,
  ImageIcon,
  DollarSign,
  Eye,
  XCircle,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Loader2,
  TrendingUp,
  Package,
  FolderTree,
  MoreVertical,
} from "lucide-react"

interface Producto {
  id: string
  codigo: string
  nombre: string
  descripcion: string
  categoriaId: string
  categoria: string
  proveedorId: string
  proveedor: string
  stock: number
  precioCompra: number
  precioVenta: number
  porcentaje: number
  estado: "disponible" | "bajo" | "agotado"
  imagen: string
  createdAt: any
}

interface Categoria {
  id: string
  codigo: string
  nombre: string
  productosCount?: number
}

interface Proveedor {
  id: string
  codigo: string
  nombre: string
  empresa: string
}

interface StockConfig {
  stockBajo: number
  stockMedio: number
}

const coloresCategoria = [
  { value: "blue", label: "Azul", class: "bg-blue-500" },
  { value: "green", label: "Verde", class: "bg-emerald-500" },
  { value: "orange", label: "Naranja", class: "bg-orange-500" },
  { value: "red", label: "Rojo", class: "bg-red-500" },
  { value: "purple", label: "Morado", class: "bg-purple-500" },
  { value: "pink", label: "Rosa", class: "bg-pink-500" },
  { value: "yellow", label: "Amarillo", class: "bg-yellow-500" },
  { value: "cyan", label: "Cian", class: "bg-cyan-500" },
]

const getColorClass = (color: string) => {
  const colorObj = coloresCategoria.find(c => c.value === color)
  return colorObj?.class || "bg-gray-500"
}

function TrendLine({ color, trend }: { color: string; trend: "up" | "down" | "stable" }) {
  const paths = {
    up: "M0,20 Q10,18 20,15 T40,12 T60,8 T80,5",
    down: "M0,5 Q10,8 20,10 T40,14 T60,17 T80,20",
    stable: "M0,12 Q20,10 40,14 Q60,10 80,12",
  }

  return (
    <ProtectedRoute requiredRole={["Administrador", "Vendedor"]}>
      <div className="space-y-6">
              {/* Product Image */}
              {selectedProduct.imagen && (
                <div className="relative w-full h-64 rounded-lg overflow-hidden bg-muted border border-border">
                  <img
                    src={selectedProduct.imagen || "/placeholder.svg"}
                    alt={selectedProduct.nombre}
                    className="w-full h-full object-contain cursor-pointer hover:opacity-90 transition-opacity"
                    onClick={() => openImageModal(selectedProduct)}
                  />
                </div>
              )}

              {/* Product Info Grid */}
              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-4">
                  <div>
                    <Label className="text-sm font-semibold text-muted-foreground">Código</Label>
                    <p className="text-lg font-mono font-medium mt-1">{selectedProduct.codigo}</p>
                  </div>
                  
                  <div>
                    <Label className="text-sm font-semibold text-muted-foreground">Nombre</Label>
                    <p className="text-lg font-semibold mt-1">{selectedProduct.nombre}</p>
                  </div>
                  
                  <div>
                    <Label className="text-sm font-semibold text-muted-foreground">Descripción</Label>
                    <p className="text-sm text-foreground mt-1 whitespace-pre-wrap">
                      {selectedProduct.descripcion || "Sin descripción"}
                    </p>
                  </div>

                  <div>
                    <Label className="text-sm font-semibold text-muted-foreground">Categoría</Label>
                    <div className="mt-1">
                      <Badge variant="outline" className="text-sm">
                        {selectedProduct.categoria}
                      </Badge>
                    </div>
                  </div>

                  <div>
                    <Label className="text-sm font-semibold text-muted-foreground">Proveedor</Label>
                    <p className="text-sm text-foreground mt-1">{selectedProduct.proveedor}</p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <Label className="text-sm font-semibold text-muted-foreground">Stock Disponible</Label>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="text-3xl font-bold">{selectedProduct.stock}</span>
                      <span className="text-sm text-muted-foreground">unidades</span>
                    </div>
                  </div>

                  <div>
                    <Label className="text-sm font-semibold text-muted-foreground">Precio de Compra</Label>
                    <p className="text-lg font-semibold mt-1">{formatCurrency(selectedProduct.precioCompra)}</p>
                  </div>

                  <div>
                    <Label className="text-sm font-semibold text-muted-foreground">Precio de Venta</Label>
                    <p className="text-lg font-semibold text-emerald-600 mt-1">
                      {formatCurrency(selectedProduct.precioVenta)}
                    </p>
                  </div>

                  <div>
                    <Label className="text-sm font-semibold text-muted-foreground">Utilidad por Unidad</Label>
                    <p className="text-lg font-semibold text-emerald-600 mt-1">
                      {formatCurrency(selectedProduct.precioVenta - selectedProduct.precioCompra)}
                    </p>
                  </div>

                  <div>
                    <Label className="text-sm font-semibold text-muted-foreground">Utilidad Total</Label>
                    <p className="text-xl font-bold text-emerald-600 mt-1">
                      {formatCurrency((selectedProduct.precioVenta - selectedProduct.precioCompra) * selectedProduct.stock)}
                    </p>
                  </div>

                  <div>
                    <Label className="text-sm font-semibold text-muted-foreground">Estado</Label>
                    <div className="mt-1">
                      {getEstadoBadge(selectedProduct.estado, selectedProduct.stock)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Value Summary Card */}
              <Card className="bg-muted/50 border-border">
                <CardHeader>
                  <CardTitle className="text-sm font-semibold">Resumen de Valores</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Valor de Compra (Inventario)</span>
                    <span className="text-sm font-semibold">
                      {formatCurrency(selectedProduct.precioCompra * selectedProduct.stock)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Valor de Venta (Inventario)</span>
                    <span className="text-sm font-semibold text-emerald-600">
                      {formatCurrency(selectedProduct.precioVenta * selectedProduct.stock)}
                    </span>
                  </div>
                  <Separator />
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-semibold">Ganancia Potencial</span>
                    <span className="text-base font-bold text-emerald-600">
                      {formatCurrency((selectedProduct.precioVenta - selectedProduct.precioCompra) * selectedProduct.stock)}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDetailDialogOpen(false)} className="bg-transparent">
              Cerrar
            </Button>
            <Button onClick={() => {
              setDetailDialogOpen(false)
              openEditDialog(selectedProduct!)
            }}>
              <Edit className="mr-2 h-4 w-4" />
              Editar Producto
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
        </TabsContent>

        {/* Categorias Tab */}
        <TabsContent value="categorias" className="space-y-6">
          <div className="flex justify-end">
            <Button 
              className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg hover-lift"
              onClick={() => {
                resetCatForm()
                setAddCategoriaOpen(true)
              }}
            >
              <Plus className="mr-2 h-4 w-4" />
              Agregar Categoría
            </Button>
          </div>

          <Card className="bg-card border-border shadow-sm">
            <CardHeader>
              <CardTitle>Lista de Categorías</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {filteredCategorias.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <FolderTree className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
                    <p>No se encontraron categorías</p>
                  </div>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {filteredCategorias.map((categoria) => (
                      <Card key={categoria.id} className="bg-card border-border">
                        <CardHeader className="pb-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className={`w-3 h-3 rounded-full ${getColorClass(categoria.color)}`} />
                              <CardTitle className="text-lg">{categoria.nombre}</CardTitle>
                            </div>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8">
                                  <MoreVertical className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => openEditCategoria(categoria)}>
                                  <Edit className="mr-2 h-4 w-4" />
                                  Editar
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem 
                                  onClick={() => openDeleteCategoria(categoria)}
                                  className="text-destructive focus:text-destructive"
                                >
                                  <Trash2 className="mr-2 h-4 w-4" />
                                  Eliminar
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </CardHeader>
                        <CardContent>
                          <p className="text-sm text-muted-foreground mb-2">{categoria.descripcion || "Sin descripción"}</p>
                          <Badge variant="secondary">
                            {categoria.productosCount || 0} productos
                          </Badge>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Add Categoria Dialog */}
          <Dialog open={addCategoriaOpen} onOpenChange={setAddCategoriaOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Agregar Categoría</DialogTitle>
                <DialogDescription>Registra una nueva categoría de productos</DialogDescription>
              </DialogHeader>
              <form onSubmit={handleAddCategoria}>
                <div className="grid gap-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="cat-nombre">Nombre *</Label>
                    <Input
                      id="cat-nombre"
                      value={catNombre}
                      onChange={(e) => setCatNombre(e.target.value)}
                      placeholder="Ej: Aseo"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="cat-descripcion">Descripción</Label>
                    <Textarea
                      id="cat-descripcion"
                      value={catDescripcion}
                      onChange={(e) => setCatDescripcion(e.target.value)}
                      placeholder="Descripción de la categoría"
                      rows={2}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="cat-color">Color</Label>
                    <Select value={catColor} onValueChange={setCatColor}>
                      <SelectTrigger>
                        <SelectValue placeholder="Seleccione color" />
                      </SelectTrigger>
                      <SelectContent>
                        {coloresCategoria.map((color) => (
                          <SelectItem key={color.value} value={color.value}>
                            <div className="flex items-center gap-2">
                              <div className={`w-4 h-4 rounded-full ${color.class}`} />
                              {color.label}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" className="bg-transparent" onClick={() => setAddCategoriaOpen(false)}>
                    Cancelar
                  </Button>
                  <Button type="submit">Agregar Categoría</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>

          {/* Edit Categoria Dialog */}
          <Dialog open={editCategoriaOpen} onOpenChange={setEditCategoriaOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Editar Categoría</DialogTitle>
                <DialogDescription>Modifica la información de la categoría</DialogDescription>
              </DialogHeader>
              <form onSubmit={handleEditCategoria}>
                <div className="grid gap-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="edit-cat-nombre">Nombre *</Label>
                    <Input
                      id="edit-cat-nombre"
                      value={catNombre}
                      onChange={(e) => setCatNombre(e.target.value)}
                      placeholder="Ej: Aseo"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-cat-descripcion">Descripción</Label>
                    <Textarea
                      id="edit-cat-descripcion"
                      value={catDescripcion}
                      onChange={(e) => setCatDescripcion(e.target.value)}
                      placeholder="Descripción de la categoría"
                      rows={2}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-cat-color">Color</Label>
                    <Select value={catColor} onValueChange={setCatColor}>
                      <SelectTrigger>
                        <SelectValue placeholder="Seleccione color" />
                      </SelectTrigger>
                      <SelectContent>
                        {coloresCategoria.map((color) => (
                          <SelectItem key={color.value} value={color.value}>
                            <div className="flex items-center gap-2">
                              <div className={`w-4 h-4 rounded-full ${color.class}`} />
                              {color.label}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" className="bg-transparent" onClick={() => setEditCategoriaOpen(false)}>
                    Cancelar
                  </Button>
                  <Button type="submit">Guardar Cambios</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>

          {/* Delete Categoria Dialog */}
          <AlertDialog open={deleteCategoriaOpen} onOpenChange={setDeleteCategoriaOpen}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Confirmar Eliminación</AlertDialogTitle>
                <AlertDialogDescription>
                  ¿Estás seguro de que deseas eliminar la categoría "{selectedCategoria?.nombre}"?
                  Esta acción no se puede deshacer.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction onClick={handleDeleteCategoria} className="bg-destructive text-destructive-foreground">
                  Eliminar
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </TabsContent>
      </Tabs>
    </div>
  )
}
