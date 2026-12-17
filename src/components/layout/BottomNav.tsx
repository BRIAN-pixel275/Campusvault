import { useEffect, useState } from 'react'
import {
  BookOpen,
  Bookmark,
  FileText,
  GraduationCap,
  Home,
  LayoutGrid,
  Library,
  LogOut,
  Settings,
  UserRound,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'

interface BottomNavProps {
  activeNav: string
  setActiveNav: (value: string) => void
}

const tabs = [
  { name: 'Overview', label: 'Home', icon: Home },
  { name: 'Student Library', label: 'Library', icon: BookOpen },
  { name: 'Course Units', label: 'Units', icon: GraduationCap },
  { name: 'Past Papers', label: 'Papers', icon: FileText },
]

const moreItems = [
  { name: 'My Library', icon: Library },
  { name: 'Bookmarks', icon: Bookmark },
  { name: 'Profile', icon: UserRound },
  { name: 'Settings', icon: Settings },
]

const SAFE_BOTTOM = 'env(safe-area-inset-bottom, 0px)'

function BottomNav({ activeNav, setActiveNav }: BottomNavProps) {
  const [moreOpen, setMoreOpen] = useState(false)

  const moreActive = moreItems.some((item) => item.name === activeNav)

  useEffect(() => {
    if (!moreOpen) return

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false)
    }

    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [moreOpen])

  const go = (name: string) => {
    setActiveNav(name)
    setMoreOpen(false)
  }

  const handleSignOut = async () => {
    setMoreOpen(false)

    const { error } = await supabase.auth.signOut()

    if (error) {
      console.error('Logout failed:', error.message)
    }
  }

  const itemClass = (active: boolean) =>
    `flex-1 flex flex-col items-center justify-center gap-0.5 rounded-full py-2 text-[10px] font-medium transition ${
      active
        ? 'bg-vault-green/90 text-white shadow-[0_4px_14px_rgba(7,155,100,0.4)]'
        : 'text-gray-700 active:bg-white/60'
    }`

  return (
    <>
      {/* Backdrop for the More sheet */}
      {moreOpen && (
        <button
          aria-label="Close menu"
          onClick={() => setMoreOpen(false)}
          className="lg:hidden fixed inset-0 z-40 bg-black/20 backdrop-blur-sm"
        />
      )}

      {/* More sheet */}
      {moreOpen && (
        <div
          role="menu"
          className="lg:hidden fixed inset-x-3 z-50 mx-auto max-w-lg rounded-3xl border border-white/60 bg-white/95 supports-[backdrop-filter]:bg-white/55 supports-[backdrop-filter]:backdrop-blur-2xl supports-[backdrop-filter]:backdrop-saturate-150 p-2 shadow-[0_16px_48px_rgba(7,29,22,0.22)]"
          style={{ bottom: `calc(${SAFE_BOTTOM} + 88px)` }}
        >
          {moreItems.map((item) => {
            const Icon = item.icon
            const active = activeNav === item.name

            return (
              <button
                key={item.name}
                role="menuitem"
                onClick={() => go(item.name)}
                className={`w-full flex items-center gap-3 rounded-2xl px-4 py-3.5 text-sm transition ${
                  active
                    ? 'bg-white/70 text-vault-green font-semibold shadow-sm'
                    : 'text-gray-800 active:bg-white/60'
                }`}
              >
                <Icon size={19} />
                {item.name}
              </button>
            )
          })}

          <div className="my-1 border-t border-black/5" />

          <button
            role="menuitem"
            onClick={handleSignOut}
            className="w-full flex items-center gap-3 rounded-2xl px-4 py-3.5 text-sm text-red-600 active:bg-red-50/70 transition"
          >
            <LogOut size={19} />
            Sign out
          </button>
        </div>
      )}

      {/* Floating bottom bar */}
      <nav
        aria-label="Main navigation"
        className="lg:hidden fixed inset-x-0 bottom-0 z-50 px-3 pointer-events-none"
        style={{ paddingBottom: `calc(${SAFE_BOTTOM} + 12px)` }}
      >
        <div className="pointer-events-auto mx-auto max-w-lg flex items-center gap-1 rounded-full border border-white/60 bg-white/95 supports-[backdrop-filter]:bg-gradient-to-b supports-[backdrop-filter]:from-white/60 supports-[backdrop-filter]:to-white/30 supports-[backdrop-filter]:backdrop-blur-2xl supports-[backdrop-filter]:backdrop-saturate-150 p-1.5 shadow-[0_8px_32px_rgba(7,29,22,0.18),inset_0_1px_0_rgba(255,255,255,0.8)] ring-1 ring-black/5">
          {tabs.map((tab) => {
            const Icon = tab.icon
            const active = activeNav === tab.name

            return (
              <button
                key={tab.name}
                onClick={() => go(tab.name)}
                aria-current={active ? 'page' : undefined}
                className={itemClass(active)}
              >
                <Icon size={20} />
                {tab.label}
              </button>
            )
          })}

          <button
            onClick={() => setMoreOpen((open) => !open)}
            aria-expanded={moreOpen}
            aria-haspopup="menu"
            className={itemClass(moreActive || moreOpen)}
          >
            <LayoutGrid size={20} />
            More
          </button>
        </div>
      </nav>
    </>
  )
}

export default BottomNav