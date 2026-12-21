// Real-time synchronization hook for backend
// Subscribes to table-level broadcast channels and auto-refetches on changes

import { useEffect, useState, useCallback, useRef, useMemo } from "react"
import { getBackend } from "@/lib/backend"
import { getToken } from "@/lib/api-client"
import { useRealtime } from "@/contexts/realtime-provider"

/**
 * useRealtimeData - Fetches data and subscribes to realtime updates for specified tables.
 * When any row in a subscribed table is inserted/updated/deleted, it auto-refetches.
 *
 * @param loadFn - Async function that returns the data
 * @param tables - List of table names to subscribe to for realtime updates
 * @param enabled - Whether to enable realtime (default: true)
 *
 * @example
 * const loadClientes = useCallback(async () => {
 *   const { data } = await getBackend().database.from("clientes").select()
 *   return data as Cliente[]
 * }, [])
 *
 * const { data, loading, refetch } = useRealtimeData(loadClientes, ["clientes", "usuarios"])
 */
export function useRealtimeData<T>(
  loadFn: () => Promise<T>,
  tables: string[],
  enabled = true,
  requireAuth = true
) {
  const { subscribe, unsubscribe, isConnected } = useRealtime()
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null)
  const loadingRef = useRef(false)
  const pendingRefetch = useRef(false)
  const pendingSilentRef = useRef(false)

  // Load data function with queue for pending refetches
  // silent=true: refresca en segundo plano sin tocar `loading` (la tabla no "parpadea")
  const loadData = useCallback(async (silent = false) => {
    // Sin sesión no hay nada que cargar (evita 401 ruidosos al cerrar sesión).
    // requireAuth=false permite cargar endpoints públicos, como el branding del login.
    if (requireAuth && typeof window !== "undefined" && !getToken()) {
      setLoading(false)
      return
    }

    if (loadingRef.current) {
      pendingRefetch.current = true
      pendingSilentRef.current = pendingSilentRef.current || silent
      return
    }
    loadingRef.current = true
    if (!silent) setLoading(true)
    try {
      const result = await loadFn()
      setData(result)
      setLastUpdate(new Date())
    } catch (error) {
      console.error("[Realtime] Error loading data:", error)
    } finally {
      if (!silent) setLoading(false)
      loadingRef.current = false
      if (pendingRefetch.current) {
        const siguienteSilencioso = pendingSilentRef.current
        pendingRefetch.current = false
        pendingSilentRef.current = false
        loadData(siguienteSilencioso)
      }
    }
  }, [loadFn, requireAuth])

  // Initial load
  useEffect(() => {
    if (!enabled) return
    loadData()
  }, [enabled, loadData])

  // Stable key for tables array to prevent unnecessary re-subscriptions
  const tablesKey = useMemo(() => tables.slice().sort().join(","), [tables])

  // Realtime subscriptions - listen for ALL events on subscribed channels
  useEffect(() => {
    if (!enabled || tables.length === 0 || !isConnected) return

    const client = getBackend()
    let mounted = true
    let unsubscribeFns: (() => void)[] = []

    const setup = async () => {
      try {
        // Connection is handled by RealtimeProvider; subscribe reference-counted.
        for (const table of tables) {
          try {
            await subscribe(table)
          } catch {
            // subscription errors handled by provider
          }
        }

        // Debounce refetches to batch near-simultaneous events (e.g. bulk insert/update)
        let debounceTimer: ReturnType<typeof setTimeout> | null = null
        const DEBOUNCE_MS = 800

        const handleUpdate = () => {
          if (!mounted) return
          if (debounceTimer) clearTimeout(debounceTimer)
          debounceTimer = setTimeout(async () => {
            if (mounted) await loadData(true)
          }, DEBOUNCE_MS)
        }

        for (const table of tables) {
          // Listen for all events on this channel using wildcard
          client.realtime.on(`${table}:*`, handleUpdate)
          // Also listen for specific event patterns that triggers publish
          client.realtime.on(`INSERT_${table}`, handleUpdate)
          client.realtime.on(`UPDATE_${table}`, handleUpdate)
          client.realtime.on(`DELETE_${table}`, handleUpdate)
        }

        unsubscribeFns = tables.flatMap((table) => [
          () => client.realtime.off(`${table}:*`, handleUpdate),
          () => client.realtime.off(`INSERT_${table}`, handleUpdate),
          () => client.realtime.off(`UPDATE_${table}`, handleUpdate),
          () => client.realtime.off(`DELETE_${table}`, handleUpdate),
        ])
      } catch (err) {
        console.error("[Realtime] Setup error:", err)
      }
    }

    setup()

    // Cleanup
    return () => {
      mounted = false
      unsubscribeFns.forEach((fn) => fn())
      for (const table of tables) {
        try {
          unsubscribe(table)
        } catch {
          // Ignore unsubscribe errors
        }
      }
    }
  }, [tablesKey, enabled, isConnected, loadData, subscribe, unsubscribe])

  return { data, loading, lastUpdate, refetch: loadData }
}

/**
 * useRealtimeSingle - Subscribes to a single table and returns the data.
 * Simpler version of useRealtimeData for pages that only read one table.
 */
export function useRealtimeSingle<T>(
  table: string,
  loadFn: () => Promise<T[]>,
  enabled = true
) {
  return useRealtimeData(loadFn, [table], enabled)
}
