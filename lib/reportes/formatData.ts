// Utilidades para formatear datos de reportes

export const formatCurrency = (value: number): string => {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value)
}

export const getMonthRange = (date: Date = new Date()) => {
  const start = new Date(date.getFullYear(), date.getMonth(), 1)
  const end = new Date(date.getFullYear(), date.getMonth() + 1, 0)
  return { start, end }
}

export const getWeekRange = (date: Date = new Date()) => {
  const start = new Date(date)
  start.setDate(date.getDate() - date.getDay())
  const end = new Date(start)
  end.setDate(start.getDate() + 6)
  return { start, end }
}

export const getTodayRange = (date: Date = new Date()) => {
  const start = new Date(date)
  start.setHours(0, 0, 0, 0)
  const end = new Date(date)
  end.setHours(23, 59, 59, 999)
  return { start, end }
}

export const formatDate = (date: any): Date => {
  if (!date) return new Date()
  if (date.toDate) return date.toDate()
  if (date instanceof Date) return date
  return new Date(date)
}

export const isDateInRange = (date: any, startDate: Date, endDate: Date): boolean => {
  const d = formatDate(date)
  return d >= startDate && d <= endDate
}
