import { useCallback, useEffect, useRef, useState } from 'react'
import { Bell, CheckCheck, FileText, Megaphone } from 'lucide-react'
import { supabase } from '../../lib/supabase'

interface NotificationItem {
  id: string
  type: 'NEW_UPLOAD' | 'ANNOUNCEMENT'
  title: string
  message: string
  is_read: boolean
  created_at: string
}

interface NotificationBellProps {
  userId: string
  onOpenLibrary: () => void
}

const POLL_MS = 60_000

const timeAgo = (iso: string) => {
  const minutes = Math.floor(
    Math.max(0, Date.now() - new Date(iso).getTime()) / 60000
  )

  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes}m ago`

  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`

  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`

  return new Date(iso).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
  })
}

function NotificationBell({ userId, onOpenLibrary }: NotificationBellProps) {
  const [items, setItems] = useState<NotificationItem[]>([])
  const [unread, setUnread] = useState(0)
  const [open, setOpen] = useState(false)
  const wrapperRef = useRef<HTMLDivElement>(null)

  const load = useCallback(async () => {
    const [listRes, countRes] = await Promise.all([
      supabase
        .from('notifications')
        .select('id, type, title, message, is_read, created_at')
        .order('created_at', { ascending: false })
        .limit(20),
      supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('is_read', false),
    ])

    if (listRes.error) {
      console.error('Could not load notifications:', listRes.error.message)
      return
    }

    setItems(listRes.data as NotificationItem[])
    setUnread(countRes.count ?? 0)
  }, [])

  // Load on mount, then refresh every minute and when the tab regains focus
  useEffect(() => {
    const initialLoad = window.setTimeout(() => {
      void load()
    }, 0)

    const timer = setInterval(() => {
      void load()
    }, POLL_MS)
    window.addEventListener('focus', load)

    return () => {
      window.clearTimeout(initialLoad)
      clearInterval(timer)
      window.removeEventListener('focus', load)
    }
  }, [userId, load])

  // Close on outside click or Escape
  useEffect(() => {
    if (!open) return

    const handleClick = (e: MouseEvent) => {
      if (!wrapperRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }

    document.addEventListener('mousedown', handleClick)
    document.addEventListener('keydown', handleKey)

    return () => {
      document.removeEventListener('mousedown', handleClick)
      document.removeEventListener('keydown', handleKey)
    }
  }, [open])

  const markRead = async (id: string) => {
    setItems((current) =>
      current.map((n) => (n.id === id ? { ...n, is_read: true } : n))
    )
    setUnread((count) => Math.max(0, count - 1))

    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', id)

    if (error) {
      console.error('Could not mark as read:', error.message)
      load()
    }
  }

  const markAllRead = async () => {
    setItems((current) => current.map((n) => ({ ...n, is_read: true })))
    setUnread(0)

    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('is_read', false)

    if (error) {
      console.error('Could not mark all as read:', error.message)
      load()
    }
  }

  const handleItemClick = (item: NotificationItem) => {
    if (!item.is_read) markRead(item.id)

    if (item.type === 'NEW_UPLOAD') {
      onOpenLibrary()
      setOpen(false)
    }
  }

  return (
    <div ref={wrapperRef} className="relative">
      <button
        onClick={() => setOpen((value) => !value)}
        aria-label={
          unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'
        }
        aria-expanded={open}
        className="relative p-2.5 rounded-full border border-gray-100 hover:bg-gray-50"
      >
        <Bell size={18} />

        {unread > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-vault-green text-white text-[10px] font-semibold flex items-center justify-center">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-x-3 top-20 sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96 z-50 rounded-2xl border border-gray-100 bg-white shadow-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <h2 className="text-sm font-semibold">Notifications</h2>

            {unread > 0 && (
              <button
                onClick={markAllRead}
                className="flex items-center gap-1.5 text-xs font-medium text-vault-green hover:underline"
              >
                <CheckCheck size={14} />
                Mark all as read
              </button>
            )}
          </div>

          <div className="max-h-[60vh] sm:max-h-96 overflow-y-auto">
            {items.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <Bell size={28} className="mx-auto text-gray-300 mb-3" />
                <p className="text-sm font-medium">You're all caught up</p>
                <p className="text-xs text-gray-400 mt-1">
                  New uploads in your course and announcements will show up
                  here.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-gray-100">
                {items.map((item) => (
                  <li key={item.id}>
                    <button
                      onClick={() => handleItemClick(item)}
                      className={`w-full flex gap-3 px-5 py-4 text-left hover:bg-gray-50 transition ${
                        item.is_read ? '' : 'bg-emerald-50/50'
                      }`}
                    >
                      <div
                        className={`mt-0.5 w-9 h-9 shrink-0 rounded-full flex items-center justify-center ${
                          item.type === 'ANNOUNCEMENT'
                            ? 'bg-amber-50 text-amber-600'
                            : 'bg-emerald-50 text-vault-green'
                        }`}
                      >
                        {item.type === 'ANNOUNCEMENT' ? (
                          <Megaphone size={17} />
                        ) : (
                          <FileText size={17} />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold leading-5">
                          {item.title}
                        </p>
                        <p className="text-xs text-gray-500 mt-0.5 leading-5 break-words">
                          {item.message}
                        </p>
                        <p className="text-[11px] text-gray-400 mt-1.5">
                          {timeAgo(item.created_at)}
                        </p>
                      </div>

                      {!item.is_read && (
                        <span className="mt-2 w-2 h-2 shrink-0 rounded-full bg-vault-green" />
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default NotificationBell