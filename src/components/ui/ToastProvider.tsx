import { useCallback, useRef, useState, type ReactNode } from 'react'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { ToastContext, type ToastType } from '../../lib/toast'

interface ToastItem {
  id: number
  message: string
  type: ToastType
}

const styles: Record<ToastType, string> = {
  success: 'bg-emerald-50 border-emerald-200 text-emerald-800',
  error: 'bg-red-50 border-red-200 text-red-700',
  info: 'bg-white border-gray-200 text-gray-700',
}

const icons: Record<ToastType, ReactNode> = {
  success: <CheckCircle2 size={18} className="shrink-0 mt-0.5" />,
  error: <AlertCircle size={18} className="shrink-0 mt-0.5" />,
  info: <Info size={18} className="shrink-0 mt-0.5" />,
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const nextId = useRef(0)

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((t) => t.id !== id))
  }, [])

  const show = useCallback(
    (message: string, type: ToastType = 'info') => {
      const id = nextId.current++
      // Keep at most 3 on screen
      setToasts((current) => [...current.slice(-2), { id, message, type }])
      setTimeout(() => dismiss(id), 4000)
    },
    [dismiss]
  )

  return (
    <ToastContext.Provider value={{ show }}>
      {children}

      <div
        aria-live="polite"
        className="fixed bottom-28 left-4 right-4 sm:left-auto sm:right-6 sm:w-80 lg:bottom-6 z-50 flex flex-col gap-2 pointer-events-none"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm shadow-lg ${styles[toast.type]}`}
          >
            {icons[toast.type]}
            <p className="flex-1">{toast.message}</p>
            <button
              onClick={() => dismiss(toast.id)}
              aria-label="Dismiss"
              className="opacity-50 hover:opacity-100"
            >
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}