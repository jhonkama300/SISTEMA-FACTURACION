"use client"

import React, { useCallback, useEffect, useMemo, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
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
import { Badge } from "@/components/ui/badge"
import { Loader2, Plus, Trash2, ShieldCheck, Eye, PenSquare, PlusCircle, XCircle } from "lucide-react"
import { getInsforge } from "@/lib/insforge"
import {
  APP_VIEWS,
  CRUD_ACTIONS,
  getCrudFlags,
  buildAllowedViews,
  type CrudAction,
  filterCrudSuffixes,
} from "@/lib/app-views"
import { useToast } from "@/hooks/use-toast"
import { useRealtimeData } from "@/hooks/use-realtime-data"

type RoleRow = {
  id: string
  name: string
  description?: string | null
  allowed_views: string[]
}

type CrudDraft = Record<string, Record<CrudAction, boolean>>

const SYSTEM_ROLES = new Set(["Administrador", "Vendedor", "Distribuidor"])

function allCrudTrue(): Record<CrudAction, boolean> {
  return { create: true, read: true, update: true, delete: true }
}

function allCrudFalse(): Record<CrudAction, boolean> {
  return { create: false, read: false, update: false, delete: false }
}

function buildCrudDraft(views: string[]): CrudDraft {
  const draft: CrudDraft = {}
  for (const view of APP_VIEWS) {
    draft[view.key] = getCrudFlags(views, view.key)
  }
  return draft
}

function draftToAllowedViews(draft: CrudDraft): string[] {
  const result: string[] = []
  for (const [viewKey, flags] of Object.entries(draft)) {
    const view = APP_VIEWS.find((v) => v.key === viewKey)
    if (view?.hasCrud) {
      result.push(...buildAllowedViews(viewKey, flags))
    } else if (flags.read) {
      result.push(viewKey)
    }
  }
  return result
}

const CRUD_ICONS: Record<CrudAction, React.ReactNode> = {
  read: <Eye className="h-3.5 w-3.5" />,
  create: <PlusCircle className="h-3.5 w-3.5" />,
  update: <PenSquare className="h-3.5 w-3.5" />,
  delete: <XCircle className="h-3.5 w-3.5" />,
}

export function RolesPermissionsManager({ onRolesChanged }: { onRolesChanged?: () => void }) {
  const { toast } = useToast()
  const insforge = getInsforge()

  const [selectedRoleId, setSelectedRoleId] = useState<string>("")
  const [draftCrud, setDraftCrud] = useState<CrudDraft>({})
  const [selectedRoleName, setSelectedRoleName] = useState("")
  const [selectedRoleDescription, setSelectedRoleDescription] = useState("")
  const [saving, setSaving] = useState(false)

  const [newRoleName, setNewRoleName] = useState("")
  const [newRoleDescription, setNewRoleDescription] = useState("")
  const [creating, setCreating] = useState(false)

  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [showSaveConfirm, setShowSaveConfirm] = useState(false)

  const loadRoles = useCallback(async (): Promise<RoleRow[]> => {
    const { data, error } = await insforge.database
      .from("roles")
      .select("id,name,description,allowed_views")
      .order("name")

    if (error) {
      console.error("[Roles] Failed to load roles:", error)
      throw error
    }

    return ((data as any[]) || []).map((r) => ({
      id: String(r.id),
      name: String(r.name || ""),
      description: (r.description as string | null) ?? "",
      allowed_views: Array.isArray(r.allowed_views) ? r.allowed_views.map((v: any) => String(v)) : [],
    }))
  }, [insforge])

  const { data: roles, loading, refetch } = useRealtimeData(loadRoles, ["roles"])

  const visibleRoles = useMemo(() => {
    return (roles || []).filter((role) => role.name !== "Administrador")
  }, [roles])

  const selectedRole = useMemo(() => {
    return visibleRoles.find((r) => r.id === selectedRoleId) || null
  }, [visibleRoles, selectedRoleId])

  // Keep selected role details and draft in sync when selection changes or roles update.
  useEffect(() => {
    if (!selectedRole) {
      setDraftCrud({})
      setSelectedRoleName("")
      setSelectedRoleDescription("")
      return
    }
    setDraftCrud(buildCrudDraft(selectedRole.allowed_views || []))
    setSelectedRoleName(selectedRole.name)
    setSelectedRoleDescription(selectedRole.description || "")
  }, [selectedRole])

  useEffect(() => {
    if (!selectedRoleId) return
    if (selectedRole) return
    if (!visibleRoles || visibleRoles.length === 0) return
    setSelectedRoleId("")
  }, [visibleRoles, selectedRoleId, selectedRole])

  const toggleCrud = (viewKey: string, action: CrudAction) => {
    const view = APP_VIEWS.find((v) => v.key === viewKey)
    if (!view?.hasCrud && action !== "read") return

    setDraftCrud((prev) => {
      const current = prev[viewKey] || allCrudFalse()
      const nextFlags = { ...current }

      if (action === "read") {
        const newRead = !current.read
        if (!newRead) {
          return { ...prev, [viewKey]: { create: false, read: false, update: false, delete: false } }
        }
        nextFlags.read = true
      } else if (action === "create") {
        nextFlags.create = !current.create
        if (nextFlags.create) nextFlags.read = true
      } else if (action === "update") {
        nextFlags.update = !current.update
        if (nextFlags.update) nextFlags.read = true
      } else if (action === "delete") {
        nextFlags.delete = !current.delete
        if (nextFlags.delete) nextFlags.read = true
      }

      return { ...prev, [viewKey]: nextFlags }
    })
  }

  const toggleModule = (viewKey: string) => {
    const view = APP_VIEWS.find((v) => v.key === viewKey)
    setDraftCrud((prev) => {
      const current = prev[viewKey]
      if (view?.hasCrud) {
        const allOn = current && current.create && current.read && current.update && current.delete
        return { ...prev, [viewKey]: allOn ? allCrudFalse() : allCrudTrue() }
      }
      return { ...prev, [viewKey]: { ...allCrudFalse(), read: !current?.read } }
    })
  }

  const selectAllCrud = () => {
    setDraftCrud((prev) => {
      const next: CrudDraft = {}
      for (const view of APP_VIEWS) {
        next[view.key] = allCrudTrue()
      }
      return next
    })
  }

  const deselectAllCrud = () => {
    setDraftCrud((prev) => {
      const next: CrudDraft = {}
      for (const view of APP_VIEWS) {
        next[view.key] = allCrudFalse()
      }
      return next
    })
  }

  const handleCreateRole = async () => {
    const name = newRoleName.trim()
    const description = newRoleDescription.trim()

    if (!name) {
      toast({ title: "Error", description: "El nombre del rol es obligatorio", variant: "destructive" })
      return
    }
    if (SYSTEM_ROLES.has(name) || (roles || []).some((role) => role.name === name)) {
      toast({ title: "Error", description: "Ese nombre de rol ya existe en el sistema", variant: "destructive" })
      return
    }

    try {
      setCreating(true)
      const { error } = await insforge.database.from("roles").insert({
        name,
        description,
        allowed_views: ["/dashboard", "/dashboard:create", "/dashboard:update", "/dashboard:delete"],
      })
      if (error) throw error

      toast({ title: "Rol creado", description: "El rol se ha creado exitosamente" })
      setNewRoleName("")
      setNewRoleDescription("")
      onRolesChanged?.()
      await refetch()
    } catch (err: any) {
      console.error("[Roles] Create role failed:", err)
      toast({
        title: "Error",
        description: err?.message || "No se pudo crear el rol",
        variant: "destructive",
      })
    } finally {
      setCreating(false)
    }
  }

  const handleSave = async () => {
    if (!selectedRole) return
    if (selectedRole.name === "Administrador") {
      toast({
        title: "Info",
        description: "El rol Administrador siempre tiene acceso total.",
      })
      return
    }

    const trimmedName = selectedRoleName.trim()
    const trimmedDescription = selectedRoleDescription.trim()

    if (!trimmedName) {
      toast({ title: "Error", description: "El nombre del rol no puede estar vacío", variant: "destructive" })
      return
    }

    if (trimmedName !== selectedRole.name) {
      const duplicateRole = (roles || []).some((role) => role.name === trimmedName && role.id !== selectedRole.id)
      if (duplicateRole || SYSTEM_ROLES.has(trimmedName)) {
        toast({ title: "Error", description: "Ya existe un rol con ese nombre", variant: "destructive" })
        return
      }
    }

    try {
      setSaving(true)
      const nextViews = draftToAllowedViews(draftCrud)
      const updates: Record<string, unknown> = {
        allowed_views: nextViews,
        description: trimmedDescription,
      }

      const nameChanged = trimmedName !== selectedRole.name
      if (nameChanged) {
        updates.name = trimmedName
      }

      const { error } = await insforge.database
        .from("roles")
        .update(updates)
        .eq("id", selectedRole.id)

      if (error) throw error

      if (nameChanged) {
        const { error: userError } = await insforge.database
          .from("usuarios")
          .update({ rol: trimmedName, updated_at: new Date().toISOString() })
          .eq("rol", selectedRole.name)

        if (userError) throw userError
      }

      toast({ title: "Permisos guardados", description: "Los permisos del rol fueron actualizados" })
      await refetch()
    } catch (err: any) {
      console.error("[Roles] Save permissions failed:", err)
      toast({
        title: "Error",
        description: err?.message || "No se pudieron guardar los permisos",
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  const canDeleteSelected = useMemo(() => {
    if (!selectedRole) return false
    if (SYSTEM_ROLES.has(selectedRole.name)) return false
    return true
  }, [selectedRole])

  const handleDeleteSelected = async () => {
    if (!selectedRole) return
    if (!canDeleteSelected) return

    try {
      setDeleteBusy(true)

      const { data: inUse } = await insforge.database
        .from("usuarios")
        .select("id")
        .eq("rol", selectedRole.name)
        .limit(1)

      if (inUse && (inUse as any[]).length > 0) {
        toast({
          title: "No permitido",
          description: "No puedes eliminar un rol que ya esta asignado a usuarios.",
          variant: "destructive",
        })
        return
      }

      const { error } = await insforge.database.from("roles").delete().eq("id", selectedRole.id)
      if (error) throw error

      toast({ title: "Rol eliminado", description: "El rol se elimino exitosamente" })
      setDeleteOpen(false)
      setSelectedRoleId("")
      onRolesChanged?.()
      await refetch()
    } catch (err: any) {
      console.error("[Roles] Delete role failed:", err)
      toast({
        title: "Error",
        description: err?.message || "No se pudo eliminar el rol",
        variant: "destructive",
      })
    } finally {
      setDeleteBusy(false)
    }
  }

  const enabledViewsCount = useMemo(() => {
    return Object.values(draftCrud).filter((f) => f.read).length
  }, [draftCrud])

  return (
    <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            Roles
          </CardTitle>
          <CardDescription>Gestiona roles y permisos de acceso.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="role-name">{selectedRole ? "Editar rol" : "Nuevo rol"}</Label>
            <Input
              id="role-name"
              placeholder="Ej: Supervisor"
              value={selectedRole ? selectedRoleName : newRoleName}
              onChange={(e) => selectedRole ? setSelectedRoleName(e.target.value) : setNewRoleName(e.target.value)}
              disabled={creating || saving}
            />
            <Input
              id="role-description"
              placeholder="Descripcion (opcional)"
              value={selectedRole ? selectedRoleDescription : newRoleDescription}
              onChange={(e) => selectedRole ? setSelectedRoleDescription(e.target.value) : setNewRoleDescription(e.target.value)}
              disabled={creating || saving}
            />
            <div className="flex gap-2">
              <Button
                onClick={selectedRole ? handleSave : handleCreateRole}
                disabled={creating || saving}
                className="flex-1 gap-2"
              >
                {creating || saving ? <Loader2 className="h-4 w-4 animate-spin" /> : selectedRole ? <ShieldCheck className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                {selectedRole ? "Guardar cambios" : "Crear rol"}
              </Button>
              {selectedRole ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    setSelectedRoleId("")
                    setSelectedRoleName("")
                    setSelectedRoleDescription("")
                  }}
                  disabled={creating || saving}
                >
                  Nuevo rol
                </Button>
              ) : null}
            </div>
          </div>

          <div className="h-px bg-border" />

          {loading ? (
            <div className="flex items-center justify-center py-8 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin mr-2" />
              Cargando roles...
            </div>
          ) : (
            <div className="space-y-2">
              {visibleRoles.map((role) => {
                const active = role.id === selectedRoleId
                return (
                  <button
                    key={role.id}
                    onClick={() => setSelectedRoleId(role.id)}
                    className={
                      "w-full text-left rounded-lg border px-3 py-2 transition-colors " +
                      (active
                        ? "bg-primary/10 border-primary/40"
                        : "bg-background hover:bg-muted border-border")
                    }
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-foreground truncate">{role.name}</span>
                      {SYSTEM_ROLES.has(role.name) && <Badge variant="secondary">Sistema</Badge>}
                    </div>
                    {role.description ? (
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{role.description}</p>
                    ) : null}
                  </button>
                )
              })}
              {(roles || []).length === 0 && (
                <p className="text-sm text-muted-foreground">No hay roles configurados.</p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between gap-2">
            <span>Permisos CRUD por Módulo</span>
            <div className="flex items-center gap-2">
              <Button onClick={() => setShowSaveConfirm(true)} disabled={!selectedRole || saving || loading}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Guardar
              </Button>
            </div>
          </CardTitle>
          <CardDescription>
            {selectedRole
              ? `Define los permisos de ${selectedRole.name} para crear, consultar, modificar y eliminar en cada módulo.`
              : "Selecciona un rol de la izquierda para editar sus permisos."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {selectedRole ? (
            <>
              {selectedRole.name !== "Administrador" && (
                <div className="flex items-center gap-2 pb-1">
                  <Button variant="outline" size="sm" onClick={selectAllCrud} className="text-xs h-7 gap-1">
                    <PlusCircle className="h-3.5 w-3.5" />
                    Seleccionar todo
                  </Button>
                  <Button variant="outline" size="sm" onClick={deselectAllCrud} className="text-xs h-7 gap-1">
                    <XCircle className="h-3.5 w-3.5" />
                    Desseleccionar todo
                  </Button>
                </div>
              )}
              <div className="grid gap-3">
                {APP_VIEWS.map((view) => {
                  const isAdmin = selectedRole.name === "Administrador"
                  const flags = draftCrud[view.key] || allCrudFalse()

                  return (
                    <div
                      key={view.key}
                      className={"rounded-lg border px-3 py-2.5 " + (isAdmin ? "opacity-70" : "")}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2">
                          <Checkbox
                            checked={flags.read}
                            onCheckedChange={() => !isAdmin && toggleModule(view.key)}
                            disabled={isAdmin}
                            className="data-[state=checked]:bg-primary"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-foreground truncate">{view.label}</p>
                            <p className="text-xs text-muted-foreground truncate">{view.key}</p>
                          </div>
                        </div>
                        {view.hasCrud && flags.read && (
                          <span className="text-[10px] text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                            {["create", "update", "delete"].filter((a) => flags[a as CrudAction]).length + 1}/4
                          </span>
                        )}
                      </div>
                      {view.hasCrud && flags.read && (
                        <div className="flex flex-wrap gap-1.5 pl-7">
                          {CRUD_ACTIONS.filter((a) => a.key !== "read").map((action) => {
                            const checked = flags[action.key]
                            return (
                              <label
                                key={action.key}
                                className={
                                  "flex items-center gap-1.5 rounded-md border px-2 py-1 cursor-pointer transition-colors text-xs " +
                                  (checked
                                    ? "bg-primary/10 border-primary/30 text-primary"
                                    : "hover:bg-muted border-border text-muted-foreground")
                                }
                              >
                                <Checkbox
                                  checked={checked}
                                  onCheckedChange={() => toggleCrud(view.key, action.key)}
                                  disabled={isAdmin}
                                  className="data-[state=checked]:bg-primary"
                                />
                                {CRUD_ICONS[action.key]}
                                {action.label}
                              </label>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </>
          ) : (
            <div className="flex items-center justify-center py-16 text-muted-foreground">
              Selecciona un rol para ver sus permisos.
            </div>
          )}

          <div className="flex items-center justify-between gap-3 pt-2">
            <div className="text-xs text-muted-foreground">
              {selectedRole ? `Módulos habilitados: ${enabledViewsCount} de ${APP_VIEWS.length}` : ""}
            </div>
            <Button
              variant="destructive"
              disabled={!selectedRole || !canDeleteSelected}
              onClick={() => setDeleteOpen(true)}
              className="gap-2"
            >
              <Trash2 className="h-4 w-4" />
              Eliminar rol
            </Button>
          </div>

          <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>¿Eliminar rol?</AlertDialogTitle>
                <AlertDialogDescription>
                  Esta accion eliminara el rol seleccionado. No se puede deshacer.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={deleteBusy}>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  onClick={(e) => {
                    e.preventDefault()
                    void handleDeleteSelected()
                  }}
                  disabled={deleteBusy}
                >
                  {deleteBusy ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                  Eliminar
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <AlertDialog open={showSaveConfirm} onOpenChange={setShowSaveConfirm}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>¿Confirmar guardado?</AlertDialogTitle>
                <AlertDialogDescription>
                  Guardarás los permisos seleccionados para el rol {selectedRole?.name}. Esta acción actualizará la configuración de acceso.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={saving}>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  onClick={async (e) => {
                    e.preventDefault()
                    setShowSaveConfirm(false)
                    await handleSave()
                  }}
                  disabled={saving}
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                  Confirmar
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>
    </div>
  )
}
