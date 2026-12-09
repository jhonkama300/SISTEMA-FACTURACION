"use client"

import { resolveImageUrl } from "@/lib/api-client"

interface AuthedImageProps {
  src: string | undefined | null
  fallback?: string
  alt?: string
  className?: string
  onClick?: () => void
}

/**
 * Displays an image resolving the URL through the centralized
 * resolveImageUrl() helper. Falls back to a placeholder if src is empty.
 */
export function AuthedImage({ src, fallback = "/placeholder.svg", alt = "", className, onClick }: AuthedImageProps) {
  const resolved = resolveImageUrl(src)

  if (!resolved) {
    return (
      <img
        src={fallback}
        alt={alt}
        className={className}
        onClick={onClick}
      />
    )
  }

  return (
    <img
      src={resolved}
      alt={alt}
      className={className}
      onClick={onClick}
    />
  )
}
