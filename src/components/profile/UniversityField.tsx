import { useState } from 'react'
import { UNIVERSITIES } from '../../lib/universities'

const OTHER = '__other__'

interface UniversityFieldProps {
  value: string
  onChange: (value: string) => void
  className: string
}

function UniversityField({ value, onChange, className }: UniversityFieldProps) {
  const [otherSelected, setOtherSelected] = useState(false)
  const otherMode =
    otherSelected || (Boolean(value) && !UNIVERSITIES.includes(value))

  const handleSelect = (selected: string) => {
    if (selected === OTHER) {
      setOtherSelected(true)
      onChange('')
    } else {
      setOtherSelected(false)
      onChange(selected)
    }
  }

  return (
    <div className="space-y-3">
      <select
        value={otherMode ? OTHER : value}
        onChange={(e) => handleSelect(e.target.value)}
        className={`${className} bg-white`}
      >
        <option value="">Select your university</option>
        {UNIVERSITIES.map((name) => (
          <option key={name} value={name}>
            {name}
          </option>
        ))}
        <option value={OTHER}>Other (type it in)</option>
      </select>

      {otherMode && (
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          maxLength={100}
          placeholder="Type your university's full name"
          className={className}
        />
      )}
    </div>
  )
}

export default UniversityField
