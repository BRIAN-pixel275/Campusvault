import { createContext, useContext } from 'react'

export type ToastType = 'success' | 'error' | 'info'

interface ToastApi {
  show: (message: string, type?: ToastType) => void
}

export const ToastContext = createContext<ToastApi>({ show: () => {} })

export const useToast = () => useContext(ToastContext)