import { useState } from 'react'
import { Megaphone } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../lib/toast'

function AnnouncementForm() {
  const { show } = useToast()
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [sending, setSending] = useState(false)

  const valid = title.trim().length >= 3 && message.trim().length >= 3

  const send = async () => {
    setSending(true)

    const { data, error } = await supabase.rpc('admin_send_announcement', {
      p_title: title,
      p_message: message,
    })

    setSending(false)
    setConfirming(false)

    if (error) {
      console.error('Announcement failed:', error.message)
      show(error.message || 'Could not send the announcement.', 'error')
      return
    }

    show(`Announcement sent to ${data} students.`, 'success')
    setTitle('')
    setMessage('')
  }

  const inputClass =
    'w-full border border-gray-200 rounded-xl py-3 px-4 text-sm outline-none focus:border-vault-green'

  return (
    <div className="border border-gray-100 rounded-2xl p-6 sm:p-8 max-w-2xl space-y-5">
      <div className="flex items-start gap-3">
        <div className="w-11 h-11 rounded-full bg-amber-50 flex items-center justify-center shrink-0">
          <Megaphone size={20} className="text-amber-600" />
        </div>
        <div>
          <h2 className="text-lg font-semibold">Send an announcement</h2>
          <p className="text-sm text-gray-500 mt-1">
            Appears in every student's notification bell. Students who turned
            announcements off in Settings won't receive it.
          </p>
        </div>
      </div>

      <div>
        <label className="text-sm font-medium block mb-2">Title</label>
        <input
          value={title}
          onChange={(e) => {
            setTitle(e.target.value)
            setConfirming(false)
          }}
          maxLength={80}
          placeholder="e.g. New semester resources are open"
          className={inputClass}
        />
      </div>

      <div>
        <label className="text-sm font-medium block mb-2">Message</label>
        <textarea
          value={message}
          onChange={(e) => {
            setMessage(e.target.value)
            setConfirming(false)
          }}
          maxLength={500}
          rows={4}
          placeholder="Keep it short and clear"
          className={`${inputClass} resize-none`}
        />
        <p className="text-[11px] text-gray-400 text-right mt-1">
          {message.length}/500
        </p>
      </div>

      {confirming ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-amber-50 border border-amber-100 px-4 py-3">
          <p className="text-sm text-amber-800 flex-1 min-w-[12rem]">
            Send this to all students? It can't be recalled.
          </p>
          <button
            onClick={() => setConfirming(false)}
            disabled={sending}
            className="text-xs font-medium rounded-lg border border-amber-200 px-4 py-2 hover:bg-amber-100 disabled:opacity-50 transition"
          >
            Cancel
          </button>
          <button
            onClick={send}
            disabled={sending}
            className="text-xs font-medium rounded-lg bg-vault-green text-white px-4 py-2 hover:opacity-90 disabled:opacity-50 transition"
          >
            {sending ? 'Sending...' : 'Yes, send'}
          </button>
        </div>
      ) : (
        <button
          onClick={() => setConfirming(true)}
          disabled={!valid}
          className="bg-vault-green text-white rounded-xl px-6 py-3 font-medium text-sm hover:opacity-90 disabled:opacity-50 transition"
        >
          Send to all students
        </button>
      )}
    </div>
  )
}

export default AnnouncementForm