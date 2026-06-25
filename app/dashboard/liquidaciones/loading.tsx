import { Loader2 } from "lucide-react"

export default function Loading() {
  return (
    <div className="p-12 flex flex-col items-center gap-3 text-slate-500">
      <Loader2 className="h-8 w-8 animate-spin" />
      <span>Cargando liquidaciones...</span>
    </div>
  )
}
