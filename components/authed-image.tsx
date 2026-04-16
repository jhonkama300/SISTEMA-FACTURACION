"use client"

import { useEffect, useState, useRef } from "react"
import { getInsforge } from "@/lib/insforge"

interface AuthedImageProps {
  src: string | undefined | null
  fallback?: string
  alt?: string
  className?: string
  onClick?: () => void
}

/**
 * Displays an InsForge storage image using the SDK's download method,
 * which adds the correct Authorization headers automatically.
 * Falls back to a placeholder if src is empty or load fails.
 */
export function AuthedImage({ src, fallback = "/placeholder.svg", alt = "", className, onClick }: AuthedImageProps) {
  const [displaySrc, setDisplaySrc] = useState<string>(fallback)
  const objectUrlRef = useRef<string | null>(null)

  useEffect(() => {
    // Clean up previous object URL
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current)
      objectUrlRef.current = null
    }

    if (!src) {
      setDisplaySrc(fallback)
      return
    }

    // Local paths and data URIs display directly
    if (src.startsWith("/") || src.startsWith("data:") || src.startsWith("blob:")) {
      setDisplaySrc(src)
      return
    }

    // Extract bucket and object path from InsForge storage URL
    // URL format: https://.../api/storage/buckets/{bucket}/objects/{encoded-path}
    const match = src.match(/\/api\/storage\/buckets\/([^/]+)\/objects\/(.+)$/)
    if (!match) {
      // Unknown URL format — try loading directly
      setDisplaySrc(src)
      return
    }

    const bucket = match[1]
    const path = decodeURIComponent(match[2])

    let cancelled = false
    const insforge = getInsforge()

    insforge.storage
      .from(bucket)
      .download(path)
      .then(({ data, error }) => {
        if (cancelled) return
        if (error || !data) {
          setDisplaySrc(fallback)
          return
        }
        const objectUrl = URL.createObjectURL(data)
        objectUrlRef.current = objectUrl
        setDisplaySrc(objectUrl)
      })

    return () => {
      cancelled = true
    }
  }, [src, fallback])

  // Revoke object URL on unmount
  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current)
      }
    }
  }, [])

  return (
    <img
      src={displaySrc}
      alt={alt}
      className={className}
      onClick={onClick}
    />
  )
}
