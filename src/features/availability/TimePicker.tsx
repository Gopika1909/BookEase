import { useEffect, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { time, type Range } from '../bookings/schedule'
import { useDismiss } from './useDismiss'

export function TimePicker({
  end,
  value,
  change,
  slots,
}: {
  end: boolean
  value: number
  change: (v: number) => void
  slots: Range[]
}) {
  const [open, setOpen] = useState(false)
  const ref = useDismiss(() => setOpen(false), open)
  useEffect(() => {
    const el = ref.current?.querySelector('.choices')
    if (open && el) el.scrollTop = Math.max(0, value / 30 - (end ? 3 : 2)) * 36
  }, [open, end, value])
  return (
    <div className="time" ref={ref}>
      <button
        type="button"
        className="slot"
        aria-label={end ? 'End time' : 'Start time'}
        onClick={() => setOpen(!open)}
      >
        {time(value)}
        <ChevronDown size={12} />
      </button>
      {open && (
        <div className="panel popover">
          <div className="choices">
            {Array.from({ length: 48 }, (_, i) => (i + Number(end)) * 30).map((t) => {
              const used = slots.some(([a, b]) => t >= a && t <= b)
              return (
                <button
                  type="button"
                  key={t}
                  disabled={used}
                  aria-pressed={value === t}
                  onClick={() => {
                    change(t)
                    setOpen(false)
                  }}
                >
                  {time(t)}
                  {used ? <span>In use</span> : value === t && <Check size={14} />}
                </button>
              )
            })}
          </div>
          <small>Times already in your hours are greyed out.</small>
        </div>
      )}
    </div>
  )
}

