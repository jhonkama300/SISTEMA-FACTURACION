import { NextRequest, NextResponse } from "next/server"

// Proxy route for InsForge storage files.
// The browser <img> tag cannot send Authorization headers,
// so this route fetches the file server-side with the anon key and returns it.
export async function GET(request: NextRequest) {
  const url = request.nextUrl.searchParams.get("url")
  if (!url) {
    return NextResponse.json({ error: "Missing url param" }, { status: 400 })
  }

  const anonKey = process.env.NEXT_PUBLIC_INSFORGE_ANON_KEY
  if (!anonKey) {
    return NextResponse.json({ error: "Missing anon key" }, { status: 500 })
  }

  try {
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${anonKey}`,
      },
    })

    if (!response.ok) {
      return NextResponse.json({ error: "Failed to fetch image" }, { status: response.status })
    }

    const contentType = response.headers.get("content-type") || "application/octet-stream"
    const body = await response.arrayBuffer()

    return new NextResponse(body, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    })
  } catch {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
