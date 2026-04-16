// Global Realtime Provider - connects to InsForge realtime server once

"use client"

import React, { createContext, useContext, useEffect, useState, useCallback } from "react"
import { getInsforge } from "@/lib/insforge"

interface RealtimeState {
  isConnected: boolean
  connectionState: "disconnected" | "connecting" | "connected"
  subscribedChannels: string[]
  reconnectCount: number
}

interface RealtimeContextType extends RealtimeState {
  subscribe: (channel: string) => Promise<void>
  unsubscribe: (channel: string) => void
  publish: (channel: string, event: string, payload: unknown) => Promise<void>
  refetch: () => void
}

const RealtimeContext = createContext<RealtimeContextType | undefined>(undefined)

export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<RealtimeState>({
    isConnected: false,
    connectionState: "disconnected",
    subscribedChannels: [],
    reconnectCount: 0,
  })

  // Global refetch trigger for pages that need it
  const [refetchKey, setRefetchKey] = useState(0)
  const refetch = useCallback(() => setRefetchKey((k) => k + 1), [])

  // Track channel subscriptions across the app (reference counted)
  const channelRefCounts = React.useRef<Record<string, { count: number; subscribing?: Promise<unknown> }>>({})

  const syncSubscribedChannels = useCallback(() => {
    const channels = Object.entries(channelRefCounts.current)
      .filter(([, v]) => v.count > 0)
      .map(([k]) => k)
      .sort()
    setState((prev) => ({ ...prev, subscribedChannels: channels }))
  }, [])

  useEffect(() => {
    const client = getInsforge()
    let mounted = true
    let disconnectHandler: () => void
    let connectHandler: () => void

    const connect = async () => {
      try {
        console.log("[Realtime] Connecting...")
        await client.realtime.connect()

        if (!mounted) return

        setState((prev) => ({
          ...prev,
          isConnected: true,
          connectionState: "connected",
        }))

        console.log("[Realtime] Connected successfully")

        // Listen for connection events and store handlers for cleanup
        disconnectHandler = () => {
          console.warn("[Realtime] Disconnected")
          if (mounted) {
            setState((prev) => ({
              ...prev,
              isConnected: false,
              connectionState: "disconnected",
            }))
          }
        }
        client.realtime.on("disconnect", disconnectHandler)

        connectHandler = () => {
          console.log("[Realtime] Reconnected")
          if (mounted) {
            setState((prev) => ({
              ...prev,
              isConnected: true,
              connectionState: "connected",
              reconnectCount: prev.reconnectCount + 1,
            }))
            // Trigger refetch after reconnect
            setRefetchKey((k) => k + 1)
          }
        }
        client.realtime.on("connect", connectHandler)
      } catch (error) {
        console.error("[Realtime] Connection failed:", error)
        if (mounted) {
          setState((prev) => ({
            ...prev,
            isConnected: false,
            connectionState: "disconnected",
          }))
        }
      }
    }

    connect()

    return () => {
      mounted = false
      // Remove event listeners before disconnecting
      if (disconnectHandler) client.realtime.off("disconnect", disconnectHandler)
      if (connectHandler) client.realtime.off("connect", connectHandler)
      try {
        client.realtime.disconnect()
      } catch {
        // Ignore
      }
    }
  }, [])

  const subscribe = useCallback(async (channel: string) => {
    const client = getInsforge()
    const entry = channelRefCounts.current[channel] || { count: 0 as number }
    entry.count += 1
    channelRefCounts.current[channel] = entry

    // If already subscribing, wait for it.
    if (entry.subscribing) {
      try {
        await entry.subscribing
      } catch {
        // Ignore; handled below.
      }
      syncSubscribedChannels()
      return
    }

    // Only the first subscriber actually subscribes.
    if (entry.count > 1) {
      syncSubscribedChannels()
      return
    }

    try {
      entry.subscribing = client.realtime.subscribe(channel)
      await entry.subscribing
      console.log(`[Realtime] Subscribed to "${channel}"`)
    } catch (error) {
      console.warn(`[Realtime] Failed to subscribe to "${channel}":`, error)
      // Roll back this subscribe attempt.
      entry.count -= 1
      if (entry.count <= 0) {
        delete channelRefCounts.current[channel]
      }
    } finally {
      delete entry.subscribing
      syncSubscribedChannels()
    }
  }, [syncSubscribedChannels])

  const unsubscribe = useCallback((channel: string) => {
    const client = getInsforge()

    const entry = channelRefCounts.current[channel]
    if (!entry) return

    entry.count -= 1
    if (entry.count > 0) {
      syncSubscribedChannels()
      return
    }

    // No more consumers.
    delete channelRefCounts.current[channel]
    syncSubscribedChannels()

    // If a subscribe is still in-flight, unsubscribe after it completes.
    if (entry.subscribing) {
      void entry.subscribing.finally(() => {
        try {
          client.realtime.unsubscribe(channel)
          console.log(`[Realtime] Unsubscribed from "${channel}"`)
        } catch {
          // Ignore
        }
      })
      return
    }

    try {
      client.realtime.unsubscribe(channel)
      console.log(`[Realtime] Unsubscribed from "${channel}"`)
    } catch {
      // Ignore
    }
  }, [syncSubscribedChannels])

  const publish = useCallback(async (channel: string, event: string, payload: unknown) => {
    const client = getInsforge()
    try {
      await client.realtime.publish(channel, event, payload)
      console.log(`[Realtime] Published "${event}" to "${channel}"`)
    } catch (error) {
      console.error(`[Realtime] Failed to publish to "${channel}":`, error)
    }
  }, [])

  return (
    <RealtimeContext.Provider value={{ ...state, subscribe, unsubscribe, publish, refetch }}>
      {children}
    </RealtimeContext.Provider>
  )
}

export function useRealtime() {
  const context = useContext(RealtimeContext)
  if (!context) {
    throw new Error("useRealtime must be used within RealtimeProvider")
  }
  return context
}
