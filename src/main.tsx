import { createRoot } from 'react-dom/client'
import { ToastProvider } from './components/ui/ToastProvider'
import PWAInstallPrompt from './components/PWAInstallPrompt'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <ToastProvider>
    <App />
    <PWAInstallPrompt />
  </ToastProvider>,
)

