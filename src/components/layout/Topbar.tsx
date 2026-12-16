import { useEffect, useState } from 'react'
import { Search, LogOut } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import LogoMark from '../LogoMark'
import NotificationBell from './NotificationBell'

interface TopbarProps {
  activeNav: string
  search: string
  setSearch: (value: string) => void
  userEmail: string
  userName: string
  userId: string
  onOpenProfile: () => void
  onOpenLibrary: () => void
}

const DESKTOP_QUERY = '(min-width: 1024px)'

// Pages where the search box does something
const SEARCHABLE_PAGES = ['Overview', 'Student Library']

function Topbar({
  activeNav,
  search,
  setSearch,
  userEmail,
  userName,
  userId,
  onOpenProfile,
  onOpenLibrary,
}: TopbarProps) {
  const [isDesktop, setIsDesktop] = useState(
    () => window.matchMedia(DESKTOP_QUERY).matches
  )

  useEffect(() => {
    const media = window.matchMedia(DESKTOP_QUERY)
    const handleChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches)

    media.addEventListener('change', handleChange)
    return () => media.removeEventListener('change', handleChange)
  }, [])

  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut()

    if (error) {
      console.error('Logout failed:', error.message)
    }
  }

  const userInitial =
    (userName || userEmail).charAt(0).toUpperCase() || 'S'

  const avatarButton = (
    <button
      onClick={onOpenProfile}
      title="Open your profile"
      aria-label="Open your profile"
      className="flex items-center gap-2 rounded-full hover:opacity-80 transition"
    >
      <div className="w-9 h-9 rounded-full bg-[#EAF5EF] flex items-center justify-center text-vault-green text-sm font-bold">
        {userInitial}
      </div>

      {isDesktop && userName && (
        <span className="text-xs font-medium max-w-[140px] truncate">
          {userName}
        </span>
      )}
    </button>
  )

  /* ---------- Phones and tablets: logo, bell, avatar (+ search) ---------- */
  if (!isDesktop) {
    return (
      <header className="mb-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <LogoMark size={34} className="shrink-0" />
            <h1 className="font-heading text-3xl leading-none">
              CAMPUS<span className="text-vault-green">VAULT</span>
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <NotificationBell userId={userId} onOpenLibrary={onOpenLibrary} />
            {avatarButton}
          </div>
        </div>

        {SEARCHABLE_PAGES.includes(activeNav) && (
          <div className="relative">
            <Search
              size={17}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
            />

            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search resources..."
              aria-label="Search resources"
              className="w-full bg-gray-50 border border-gray-100 rounded-full pl-11 pr-4 py-3 text-sm outline-none focus:border-vault-green"
            />
          </div>
        )}
      </header>
    )
  }

  /* ---------- Desktop ---------- */
  return (
    <div className="flex items-center justify-between gap-4 mb-12">
      <div className="flex items-center gap-2 text-xs text-gray-400">
        Workspace
        <span>/</span>
        <span className="text-black font-medium">{activeNav}</span>
      </div>

      <div className="flex items-center gap-3 ml-auto">
        <div className="relative">
          <Search
            size={17}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          />

          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search resources..."
            className="bg-gray-50 border border-gray-100 rounded-full pl-10 pr-4 py-2.5 text-xs w-64 outline-none focus:border-vault-green"
          />
        </div>

        <NotificationBell userId={userId} onOpenLibrary={onOpenLibrary} />

        {avatarButton}

        <button
          onClick={handleLogout}
          title="Sign out"
          aria-label="Sign out"
          className="flex items-center gap-2 px-3 py-2.5 rounded-full border border-gray-100 hover:bg-red-50 hover:text-red-600 transition text-gray-500"
        >
          <LogOut size={17} />
          <span className="text-xs font-medium">Logout</span>
        </button>
      </div>
    </div>
  )
}

export default Topbar