import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Download, X } from 'lucide-react'
import LogoMark from './LogoMark'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

interface NavigatorWithStandalone extends Navigator {
  standalone?: boolean
}

const DISMISSED_KEY = 'campusvault-install-prompt-dismissed'
const INSTALLED_KEY = 'campusvault-app-installed'

function PWAInstallPrompt() {
  const [isOpen, setIsOpen] = useState(false)
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null)
  const [showInstructions, setShowInstructions] = useState(false)
  const [isInstalling, setIsInstalling] = useState(false)
  const [installError, setInstallError] = useState('')

  useEffect(() => {
    const isInstalled =
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as NavigatorWithStandalone).standalone === true

    if (isInstalled) {
      localStorage.setItem(INSTALLED_KEY, 'true')
      return
    }

    if (
      localStorage.getItem(INSTALLED_KEY) === 'true' ||
      sessionStorage.getItem(DISMISSED_KEY) === 'true'
    ) {
      return
    }

    const handleBeforeInstallPrompt = (event: Event) => {
      if (sessionStorage.getItem(DISMISSED_KEY) === 'true') return

      event.preventDefault()
      setInstallPrompt(event as BeforeInstallPromptEvent)
    }

    const handleAppInstalled = () => {
      localStorage.setItem(INSTALLED_KEY, 'true')
      setIsOpen(false)
      setInstallPrompt(null)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    window.addEventListener('appinstalled', handleAppInstalled)
    const openTimeout = window.setTimeout(() => setIsOpen(true), 0)

    return () => {
      window.clearTimeout(openTimeout)
      window.removeEventListener(
        'beforeinstallprompt',
        handleBeforeInstallPrompt
      )
      window.removeEventListener('appinstalled', handleAppInstalled)
    }
  }, [])

  const dismiss = () => {
    sessionStorage.setItem(DISMISSED_KEY, 'true')
    setIsOpen(false)
  }

  const handleInstall = async () => {
    if (!installPrompt) {
      setShowInstructions(true)
      return
    }

    setIsInstalling(true)
    setInstallError('')

    try {
      await installPrompt.prompt()
      const { outcome } = await installPrompt.userChoice
      setInstallPrompt(null)

      if (outcome === 'accepted') {
        dismiss()
      } else {
        setShowInstructions(true)
      }
    } catch (error) {
      console.error('Could not start app installation:', error)
      setInstallError(
        'The install prompt could not be opened. You can install CampusVault from your browser menu.'
      )
      setShowInstructions(true)
    } finally {
      setIsInstalling(false)
    }
  }

  if (!isOpen) return null

  const isIOS =
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const instructions = isIOS
    ? 'In Safari, tap Share, then choose Add to Home Screen.'
    : /android/i.test(navigator.userAgent)
      ? 'Open your browser menu and choose Install app or Add to Home screen.'
      : 'Use the install icon in your address bar, or choose Install CampusVault from your browser menu.'

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center px-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-prompt-title"
      aria-describedby="install-prompt-description"
    >
      <button
        type="button"
        className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
        aria-label="Close install prompt"
        onClick={dismiss}
      />

      <div className="relative w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
        <button
          type="button"
          onClick={dismiss}
          aria-label="Not now"
          className="absolute right-4 top-4 rounded-full p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
        >
          <X size={20} />
        </button>

        <LogoMark size={48} className="mb-4" />

        <h2 id="install-prompt-title" className="text-lg font-semibold">
          Install CampusVault
        </h2>
        <p
          id="install-prompt-description"
          className="mt-2 text-sm leading-6 text-gray-500"
        >
          Add CampusVault to your device for quick access to your academic
          resources.
        </p>

        {showInstructions && (
          <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm leading-6 text-emerald-900">
            {instructions}
          </p>
        )}

        {installError && (
          <p className="mt-3 text-sm text-red-600">{installError}</p>
        )}

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={dismiss}
            className="flex-1 rounded-xl border border-gray-200 py-2.5 text-sm font-medium hover:bg-gray-50 transition"
          >
            Not now
          </button>
          <button
            type="button"
            onClick={handleInstall}
            disabled={isInstalling}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-vault-green py-2.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50 transition"
          >
            <Download size={16} />
            {isInstalling
              ? 'Opening...'
              : installPrompt
                ? 'Install app'
                : 'How to install'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}

export default PWAInstallPrompt
