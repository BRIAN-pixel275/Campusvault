import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Flag } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../lib/toast'
import type { Resource } from '../../types/resource'

const REASONS = [
  { value: 'INCORRECT', label: 'Incorrect academic material' },
  { value: 'DUPLICATE', label: 'Duplicate of another resource' },
  { value: 'INAPPROPRIATE', label: 'Inappropriate content' },
  { value: 'MISLEADING_TITLE', label: 'Misleading title or unit' },
  { value: 'BROKEN_FILE', label: "File won't open or is broken" },
  { value: 'OTHER', label: 'Something else' },
]

interface ReportDialogProps {
  resource: Resource
  open: boolean
  onClose: () => void
}

function ReportDialog({ resource, open, onClose }: ReportDialogProps) {
  const { show } = useToast()
  const [reason, setReason] = useState('')
  const [description, setDescription] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (open) {
      setReason('')
      setDescription('')
    }
  }, [open])

  useEffect(() => {
    if (!open) return

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose()
    }

    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, submitting, onClose])

  if (!open) return null

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!reason) return

    setSubmitting(true)

    const { error } = await supabase.from('reports').insert({
      resource_id: resource.id,
      reason,
      description: description.trim() || null,
    })

    setSubmitting(false)

    if (error) {
      if (error.code === '23505') {
        show("You've already reported this resource.", 'info')
        onClose()
      } else {
        console.error('Report failed:', error.message)
        show('Could not send your report. Please try again.', 'error')
      }
      return
    }

    show('Thanks, your report has been sent to the moderators.', 'success')
    onClose()
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-title"
    >
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
        onClick={() => !submitting && onClose()}
      />

      <form
        onSubmit={handleSubmit}
        className="relative w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
      >
        <div className="w-11 h-11 rounded-full bg-amber-50 flex items-center justify-center mb-4">
          <Flag size={20} className="text-amber-600" />
        </div>

        <h2 id="report-title" className="text-lg font-semibold">
          Report this resource
        </h2>
        <p className="text-sm text-gray-500 mt-1 truncate">{resource.title}</p>

        <fieldset className="mt-5 space-y-2">
          <legend className="text-sm font-medium mb-2">
            What's wrong with it?
          </legend>

          {REASONS.map((r) => (
            <label
              key={r.value}
              className={`flex items-center gap-3 rounded-xl border px-4 py-2.5 text-sm cursor-pointer transition ${
                reason === r.value
                  ? 'border-vault-green bg-emerald-50'
                  : 'border-gray-200 hover:bg-gray-50'
              }`}
            >
              <input
                type="radio"
                name="reason"
                value={r.value}
                checked={reason === r.value}
                onChange={() => setReason(r.value)}
                className="accent-[#079B64]"
              />
              {r.label}
            </label>
          ))}
        </fieldset>

        <div className="mt-5">
          <label className="text-sm font-medium block mb-2">
            Details{' '}
            <span className="text-gray-400 font-normal">(optional)</span>
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={500}
            rows={3}
            placeholder="Anything that will help a moderator check this"
            className="w-full border border-gray-200 rounded-xl py-3 px-4 text-sm outline-none focus:border-vault-green resize-none"
          />
          <p className="text-[11px] text-gray-400 text-right mt-1">
            {description.length}/500
          </p>
        </div>

        <div className="flex gap-3 mt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="flex-1 rounded-xl border border-gray-200 py-2.5 text-sm font-medium hover:bg-gray-50 disabled:opacity-50 transition"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={!reason || submitting}
            className="flex-1 rounded-xl bg-vault-green text-white py-2.5 text-sm font-medium hover:opacity-90 disabled:opacity-50 transition"
          >
            {submitting ? 'Sending...' : 'Send report'}
          </button>
        </div>
      </form>
    </div>,
    document.body
  )
}

export default ReportDialog
