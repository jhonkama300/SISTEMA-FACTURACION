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
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Loader2, Plus, Trash2, ShieldCheck } from "lucide-react"
import { getInsforge } from "@/lib/insforge"
import { APP_VIEWS, DEFAULT_ROLE_VIEW_ACCESS } from "@/lib/app-views"
import { useToast } from "@/hooks/use-toast"
import { useRealtimeData } from "@/hooks/use-realtime-data"

type RoleRow = {
  id: string
  name: string
  description?: string | null
  allowed_views: string[]
}

const SYSTEM_ROLES = new Set(["Administrador", "Vendedor", "Distribuidor"])

export function RolesPermissionsManager({ onRolesChanged }: { onRolesChanged?: () => void }) {
  const { toast } = useToast()
  const insforge = getInsforge()

  const [selectedRoleId, setSelectedRoleId] = useState<string>("")
  const [draftViews, setDraftViews] = useState<Set<string>>(new Set())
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
      setDraftViews(new Set())
      setSelectedRoleName("")
      setSelectedRoleDescription("")
      return
    }
    setDraftViews(new Set(selectedRole.allowed_views || []))
    setSelectedRoleName(selectedRole.name)
    setSelectedRoleDescription(selectedRole.description || "")
  }, [selectedRole])

  useEffect(() => {
    if (!selectedRoleId) return
    if (selectedRole) return
    if (!visibleRoles || visibleRoles.length === 0) return
    setSelectedRoleId("")
  }, [visibleRoles, selectedRoleId, selectedRole])

  const toggleView = (key: string) => {
    setDraftViews((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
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
        allowed_views: ["/dashboard"],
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
      const nextViews = Array.from(draftViews)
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

      // Prevent deleting roles in use.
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

  return (
    <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            Roles
          </CardTitle>
          <CardDescription>Gestiona roles y permisos de acceso a vistas.</CardDescription>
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
            <span>Permisos por Vista</span>
            <div className="flex items-center gap-2">
              <Button onClick={() => setShowSaveConfirm(true)} disabled={!selectedRole || saving || loading}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Guardar
              </Button>
            </div>
          </CardTitle>
          <CardDescription>
            {selectedRole
              ? `Define las vistas habilitadas para el rol ${selectedRole.name}.`
              : "Selecciona un rol para editar permisos."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {selectedRole ? (
            <>
              <div className="grid gap-3 md:grid-cols-2">
                {APP_VIEWS.map((view) => {
                  const checked = draftViews.has(view.key)
                  const disabled = selectedRole.name === "Administrador"
                  return (
                    <label
                      key={view.key}
                      className={
                        "flex items-center gap-3 rounded-lg border px-3 py-2 " +
                        (disabled ? "opacity-70" : "hover:bg-muted")
                      }
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={() => toggleView(view.key)}
                        disabled={disabled}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{view.label}</p>
                        <p className="text-xs text-muted-foreground truncate">{view.key}</p>
                      </div>
                    </label>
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
              {selectedRole ? `Vistas habilitadas: ${draftViews.size}` : ""}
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
