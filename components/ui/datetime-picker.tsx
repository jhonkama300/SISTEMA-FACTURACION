"use client"

import * as React from "react"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import { CalendarIcon } from "lucide-react"
import { Calendar } from "@/components/ui/calendar"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"

interface DateTimePickerProps {
  value?: Date | null
  onChange?: (date: Date | null) => void
  placeholder?: string
  className?: string
  disabled?: boolean
}

export function DateTimePicker({
  value,
  onChange,
  placeholder = "Seleccionar fecha",
  className,
  disabled,
}: DateTimePickerProps) {
  const [open, setOpen] = React.useState(false)
  const [tempDate, setTempDate] = React.useState<Date | null>(value ?? null)

  React.useEffect(() => {
    if (open) {
      setTempDate(value ?? null)
    }
  }, [open])

  function handleSelect(d: Date | undefined) {
    const selected = d ?? null
    setTempDate(selected)
    onChange?.(selected)
    setOpen(false)
  }

  function handleNull() {
    onChange?.(null)
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          disabled={disabled}
          className={cn(
            "justify-start text-left font-normal",
            !value && "text-muted-foreground",
            className
          )}
        >
          <CalendarIcon className="mr-2 h-4 w-4 shrink-0" />
          {value ? format(value, "dd/MM/yyyy", { locale: es }) : placeholder}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={tempDate ?? undefined}
          onSelect={handleSelect}
          initialFocus
          locale={es}
        />
        <div className="border-t border-border p-2 flex justify-end">
          <Button variant="ghost" size="sm" onClick={handleNull}>
            Limpiar
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
