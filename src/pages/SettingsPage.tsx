import { useEffect, useState, type ReactNode } from 'react'
import {
  FileText,
  Info,
  KeyRound,
  LogOut,
  Megaphone,
  Settings as SettingsIcon,
  UserRound,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useToast } from '../lib/toast'

// Put your support address here to show a "Contact support" link
const SUPPORT_EMAIL = ''
const APP_VERSION = '1.0.0'

interface SettingsPageProps {
  userId: string
  email: string
  onOpenProfile: () => void
}

type SettingKey = 'notify_new_uploads' | 'notify_announcements'

interface NotificationSettings {
  notify_new_uploads: boolean
  notify_announcements: boolean
}

interface Feedback {
  type: 'success' | 'error'
  text: string
}

interface ToggleRowProps {
  icon: ReactNode
  title: string
  description: string
  checked: boolean
  disabled?: boolean
  onChange: (value: boolean) => void
}

function ToggleRow({
  icon,
  title,
  description,
  checked,
  disabled,
  onChange,
}: ToggleRowProps) {
  const labelId = `toggle-${title.replace(/\s+/g, '-').toLowerCase()}`

  return (
    <div className="flex items-start gap-4 py-4">
      <div className="w-10 h-10 shrink-0 rounded-full bg-emerald-50 text-vault-green flex items-center justify-center">
        {icon}
      </div>

      <div className="flex-1 min-w-0">
        <p id={labelId} className="text-sm font-semibold">
          {title}
        </p>
        <p className="text-xs text-gray-500 mt-1 leading-5">{description}</p>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative mt-1 h-6 w-11 shrink-0 rounded-full transition disabled:opacity-50 ${
          checked ? 'bg-vault-green' : 'bg-gray-200'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-5' : ''
          }`}
        />
      </button>
    </div>
  )
}

function SettingsPage({ userId, email, onOpenProfile }: SettingsPageProps) {
  const { show } = useToast()

  const [settings, setSettings] = useState<NotificationSettings>({
    notify_new_uploads: true,
    notify_announcements: true,
  })
  const [settingsLoading, setSettingsLoading] = useState(true)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [savingPassword, setSavingPassword] = useState(false)
  const [passwordFeedback, setPasswordFeedback] = useState<Feedback | null>(
    null
  )

  useEffect(() => {
    let cancelled = false

    const loadSettings = async () => {
      const { data, error } = await supabase
        .from('user_settings')
        .select('notify_new_uploads, notify_announcements')
        .eq('user_id', userId)
        .maybeSingle()

      if (cancelled) return

      if (error) {
        console.error('Could not load settings:', error.message)
      } else if (data) {
        setSettings(data as NotificationSettings)
      }

      setSettingsLoading(false)
    }

    loadSettings()

    return () => {
      cancelled = true
    }
  }, [userId])

  const updateSetting = async (key: SettingKey, value: boolean) => {
    const previous = settings

    // Flip the switch immediately, undo it if the save fails
    setSettings({ ...settings, [key]: value })

    const { error } = await supabase.from('user_settings').upsert({
      user_id: userId,
      [key]: value,
      updated_at: new Date().toISOString(),
    })

    if (error) {
      console.error('Could not save setting:', error.message)
      setSettings(previous)
      show('Could not save that change. Please try again.', 'error')
    }
  }

  const handleChangePassword = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault()
    setPasswordFeedback(null)

    if (newPassword !== confirmPassword) {
      setPasswordFeedback({
        type: 'error',
        text: 'The new passwords do not match.',
      })
      return
    }

    if (newPassword === currentPassword) {
      setPasswordFeedback({
        type: 'error',
        text: 'Your new password must be different from the current one.',
      })
      return
    }

    setSavingPassword(true)

    // Confirm the current password first, in case someone else has the device
    const { error: verifyError } = await supabase.auth.signInWithPassword({
      email,
      password: currentPassword,
    })

    if (verifyError) {
      setSavingPassword(false)
      setPasswordFeedback({
        type: 'error',
        text: 'Your current password is incorrect.',
      })
      return
    }

    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    })

    setSavingPassword(false)

    if (error) {
      setPasswordFeedback({ type: 'error', text: error.message })
      return
    }

    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    show('Password updated.', 'success')
  }

  const handleSignOut = async (everywhere: boolean) => {
    const { error } = await supabase.auth.signOut(
      everywhere ? { scope: 'global' } : undefined
    )

    if (error) {
      console.error('Sign out failed:', error.message)
      show('Could not sign out. Please try again.', 'error')
    }
  }

  const inputClass =
    'w-full border border-gray-200 rounded-xl py-3 px-4 text-sm outline-none focus:border-vault-green'
  const cardClass = 'border border-gray-100 rounded-2xl p-6 sm:p-8 bg-white'

  return (
    <div className="space-y-8 max-w-2xl">
      <section>
        <div className="flex items-center gap-2 text-vault-green mb-2">
          <SettingsIcon size={20} />
          <span className="text-xs font-semibold uppercase tracking-widest">
            Preferences
          </span>
        </div>

        <h1 className="font-heading text-4xl sm:text-5xl tracking-wide">
          SETTINGS
        </h1>
      </section>

      {/* Account */}
      <section className={cardClass}>
        <div className="flex items-center gap-2 mb-5">
          <UserRound size={18} className="text-vault-green" />
          <h2 className="font-heading text-2xl tracking-wide">ACCOUNT</h2>
        </div>

        <div className="space-y-4">
          <div>
            <label className="text-sm font-medium block mb-2">Email</label>
            <input
              value={email}
              disabled
              className={`${inputClass} bg-gray-50 text-gray-400 cursor-not-allowed`}
            />
            <p className="text-xs text-gray-400 mt-1.5">
              Your email is private and isn't shown to other students.
            </p>
          </div>

          <button
            onClick={onOpenProfile}
            className="text-xs font-medium rounded-lg border border-gray-200 px-4 py-2.5 hover:border-vault-green hover:text-vault-green transition"
          >
            Edit name, university and course
          </button>
        </div>
      </section>

      {/* Notifications */}
      <section className={cardClass}>
        <div className="flex items-center gap-2 mb-1">
          <Megaphone size={18} className="text-vault-green" />
          <h2 className="font-heading text-2xl tracking-wide">
            NOTIFICATIONS
          </h2>
        </div>

        <div className="divide-y divide-gray-100">
          <ToggleRow
            icon={<FileText size={18} />}
            title="New uploads in my course"
            description="Get notified when a student from your university and course uploads a resource. Needs your university and course filled in on your profile."
            checked={settings.notify_new_uploads}
            disabled={settingsLoading}
            onChange={(value) => updateSetting('notify_new_uploads', value)}
          />

          <ToggleRow
            icon={<Megaphone size={18} />}
            title="Announcements"
            description="Updates and news from the CampusVault team."
            checked={settings.notify_announcements}
            disabled={settingsLoading}
            onChange={(value) => updateSetting('notify_announcements', value)}
          />
        </div>
      </section>

      {/* Password */}
      <section className={cardClass}>
        <div className="flex items-center gap-2 mb-5">
          <KeyRound size={18} className="text-vault-green" />
          <h2 className="font-heading text-2xl tracking-wide">
            CHANGE PASSWORD
          </h2>
        </div>

        <form onSubmit={handleChangePassword} className="space-y-4">
          <div>
            <label className="text-sm font-medium block mb-2">
              Current password
            </label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className="text-sm font-medium block mb-2">
              New password
            </label>
            <input
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className="text-sm font-medium block mb-2">
              Confirm new password
            </label>
            <input
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={inputClass}
            />
          </div>

          {passwordFeedback && (
            <div
              className={`rounded-xl p-3 text-sm border ${
                passwordFeedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-100 text-emerald-700'
                  : 'bg-red-50 border-red-100 text-red-600'
              }`}
            >
              {passwordFeedback.text}
            </div>
          )}

          <button
            type="submit"
            disabled={savingPassword}
            className="bg-vault-green text-white rounded-xl px-6 py-3 font-medium text-sm hover:opacity-90 transition disabled:opacity-50"
          >
            {savingPassword ? 'Updating...' : 'Update password'}
          </button>
        </form>
      </section>

      {/* Sign out */}
      <section className={cardClass}>
        <div className="flex items-center gap-2 mb-5">
          <LogOut size={18} className="text-vault-green" />
          <h2 className="font-heading text-2xl tracking-wide">SIGN OUT</h2>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            onClick={() => handleSignOut(false)}
            className="text-sm font-medium rounded-xl border border-gray-200 px-5 py-3 hover:bg-gray-50 transition"
          >
            Sign out
          </button>

          <button
            onClick={() => handleSignOut(true)}
            className="text-sm font-medium rounded-xl border border-red-200 text-red-600 px-5 py-3 hover:bg-red-50 transition"
          >
            Sign out of all devices
          </button>
        </div>

        <p className="text-xs text-gray-400 mt-3">
          Use "all devices" if you lost a phone or used a shared computer.
        </p>
      </section>

      {/* About */}
      <section className={cardClass}>
        <div className="flex items-center gap-2 mb-5">
          <Info size={18} className="text-vault-green" />
          <h2 className="font-heading text-2xl tracking-wide">ABOUT</h2>
        </div>

        <div className="space-y-3 text-sm text-gray-600">
          <p>
            <span className="font-semibold text-vault-black">CampusVault</span>{' '}
            · Version {APP_VERSION}
          </p>

          <p className="text-xs text-gray-500 leading-5">
            Other signed-in students can see your name, university, course and
            year of study, and the resources you upload. Your email address and
            bookmarks are private to you.
          </p>

          {SUPPORT_EMAIL && (
            <a
              href={`mailto:${SUPPORT_EMAIL}?subject=CampusVault%20support`}
              className="inline-block text-xs font-medium text-vault-green hover:underline"
            >
              Contact support
            </a>
          )}
        </div>
      </section>
    </div>
  )
}

export default SettingsPage