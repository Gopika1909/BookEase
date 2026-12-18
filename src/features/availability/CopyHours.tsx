import { useState } from 'react'
import { days, time, type Range } from '../bookings/schedule'
import { useDismiss } from './useDismiss'

export function CopyHours({
  day,
  hours,
  apply,
  close,
}: {
  day: number
  hours: Range[][]
  apply: (to: number[]) => void
  close: () => void
}) {
  const targets = days.map((_, i) => i).filter((i) => i !== day)
  const same = targets.filter((i) => JSON.stringify(hours[i]) === JSON.stringify(hours[day]))
  const available = targets.filter((i) => !same.includes(i))
  const weekdays = available.filter((i) => i < 5)
  const [to, setTo] = useState(weekdays.length ? weekdays : available.slice(0, 1))
  const ref = useDismiss(close)
  return (
    <div className="panel popover copy-pop" ref={ref}>
      <strong>Copy {days[day]}’s hours to</strong>
      <small>{hours[day].map(([a, b]) => time(a) + ' – ' + time(b)).join(', ') || 'Unavailable'}</small>
      {!!same.length && (
        <div className="same-note">
          {same.map((i) => days[i].slice(0, 3)).join(', ')} already have these hours — nothing to copy
          there.
        </div>
      )}
      {days.map(
        (name, i) =>
          i !== day && (
            <label key={name}>
              <input
                type="checkbox"
                disabled={same.includes(i)}
                checked={same.includes(i) || to.includes(i)}
                onChange={(e) => setTo(e.target.checked ? [...to, i] : to.filter((n) => n !== i))}
              />
              {name}
              {same.includes(i) ? (
                <small>Same hours</small>
              ) : (
                !hours[i].length && <small>Turns it on</small>
              )}
            </label>
          ),
      )}
      <small>Replaces the hours on the days you pick.</small>
      <footer>
        <button type="button" onClick={close}>
          Cancel
        </button>
        <button type="button" className="dark" disabled={!to.length} onClick={() => apply(to)}>
          Copy to {to.length === 1 ? days[to[0]] : to.length + ' days'}
        </button>
      </footer>
    </div>
  )
}

