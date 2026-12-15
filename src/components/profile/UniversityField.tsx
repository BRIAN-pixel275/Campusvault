import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown, X } from 'lucide-react'
import { UNIVERSITIES, searchUniversities } from '../../lib/universities'

interface UniversityFieldProps {
  value: string
  onChange: (value: string) => void
  className: string
}

interface Item {
  name: string
  custom: boolean
}

function UniversityField({ value, onChange, className }: UniversityFieldProps) {
  const [editing, setEditing] = useState(false)
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState(false)
  const [highlight, setHighlight] = useState(0)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const listId = useId()

  // Untouched text shows the full list; typing narrows it down
  const filtering = editing && search !== value
  const typed = search.trim()

  const items: Item[] = (filtering ? searchUniversities(search) : UNIVERSITIES).map(
    (name) => ({ name, custom: false })
  )

  // Offer the typed text as-is when it isn't in the list
  const exactMatch = UNIVERSITIES.some(
    (u) => u.toLowerCase() === typed.toLowerCase()
  )
  if (filtering && typed.length > 1 && !exactMatch) {
    items.push({ name: typed, custom: true })
  }

  const close = () => {
    setOpen(false)
    setEditing(false)
    setSearch('')
  }

  const choose = (item: Item) => {
    onChange(item.name)
    close()
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (!open) {
        setOpen(true)
        return
      }
      setHighlight((h) => Math.min(h + 1, items.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHighlight((h) => Math.max(h - 1, 0))
    } else if (e.key === 'Enter') {
      if (open && items[highlight]) {
        e.preventDefault() // don't submit the profile form
        choose(items[highlight])
      }
    } else if (e.key === 'Escape') {
      close()
    }
  }

  // Keep the highlighted option visible while using the arrow keys
  useEffect(() => {
    if (!open) return
    document
      .getElementById(`${listId}-${highlight}`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [highlight, open, listId])

  return (
    <div
      ref={wrapperRef}
      className="relative"
      onBlur={(e) => {
        // Close when focus leaves the whole field, not when moving inside it
        if (!wrapperRef.current?.contains(e.relatedTarget as Node)) close()
      }}
    >
      <input
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open ? `${listId}-${highlight}` : undefined}
        value={editing ? search : value}
        onFocus={(e) => {
          setEditing(true)
          setSearch(value)
          setOpen(true)
          setHighlight(0)
          e.target.select() // first keystroke replaces the current value
        }}
        onChange={(e) => {
          setEditing(true)
          setSearch(e.target.value)
          setOpen(true)
          setHighlight(0)
        }}
        onKeyDown={handleKeyDown}
        maxLength={100}
        autoComplete="off"
        placeholder="Start typing your university..."
        className={`${className} pr-16`}
      />

      <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5 text-gray-400">
        {value && (
          <button
            type="button"
            aria-label="Clear university"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onChange('')
              close()
            }}
            className="hover:text-gray-600"
          >
            <X size={16} />
          </button>
        )}
        <ChevronDown size={16} className="pointer-events-none" />
      </div>

      {open && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1 w-full max-h-64 overflow-y-auto rounded-xl border border-gray-200 bg-white shadow-lg py-1"
        >
          {items.length === 0 && (
            <li className="px-4 py-3 text-sm text-gray-400">
              No universities found. Keep typing the full name.
            </li>
          )}

          {items.map((item, index) => (
            <li
              key={`${item.custom ? 'custom' : 'list'}-${item.name}`}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={item.name === value}
              // mousedown (not click) so the input keeps focus
              onMouseDown={(e) => {
                e.preventDefault()
                choose(item)
              }}
              onMouseEnter={() => setHighlight(index)}
              className={`flex items-center justify-between gap-3 px-4 py-2.5 text-sm cursor-pointer ${
                index === highlight ? 'bg-emerald-50' : ''
              }`}
            >
              <span>
                {item.custom ? (
                  <>
                    Use <span className="font-medium">“{item.name}”</span>
                  </>
                ) : (
                  item.name
                )}
              </span>

              {!item.custom && item.name === value && (
                <Check size={16} className="text-vault-green shrink-0" />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default UniversityField