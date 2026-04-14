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

  useEffect(() => {
    const client = getInsforge()
    let mounted = true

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

        // Listen for connection events
        client.realtime.on("disconnect", () => {
          console.warn("[Realtime] Disconnected")
          setState((prev) => ({
            ...prev,
            isConnected: false,
            connectionState: "disconnected",
          }))
        })

        client.realtime.on("connect", () => {
          console.log("[Realtime] Reconnected")
          setState((prev) => ({
            ...prev,
            isConnected: true,
            connectionState: "connected",
            reconnectCount: prev.reconnectCount + 1,
          }))
          // Trigger refetch after reconnect
          if (mounted) setRefetchKey((k) => k + 1)
        })
      } catch (error) {
        console.error("[Realtime] Connection failed:", error)
        setState((prev) => ({
          ...prev,
          isConnected: false,
          connectionState: "disconnected",
        }))
      }
    }

    connect()

    return () => {
      mounted = false
      try {
        client.realtime.disconnect()
      } catch {
        // Ignore
      }
    }
  }, [])

  const subscribe = useCallback(async (channel: string) => {
    const client = getInsforge()
    try {
      await client.realtime.subscribe(channel)
      setState((prev) => ({
        ...prev,
        subscribedChannels: [...prev.subscribedChannels, channel],
      }))
      console.log(`[Realtime] Subscribed to "${channel}"`)
    } catch (error) {
      console.warn(`[Realtime] Failed to subscribe to "${channel}":`, error)
    }
  }, [])

  const unsubscribe = useCallback((channel: string) => {
    const client = getInsforge()
    try {
      client.realtime.unsubscribe(channel)
      setState((prev) => ({
        ...prev,
        subscribedChannels: prev.subscribedChannels.filter((c) => c !== channel),
      }))
      console.log(`[Realtime] Unsubscribed from "${channel}"`)
    } catch {
      // Ignore
    }
  }, [])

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
