import { useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, TriangleAlert, X } from 'lucide-react'
import { Overlay } from '../../components/ui'
import { blockLabel, days, displayDate, type Block, type Call } from '../bookings/schedule'

export function Calendar({
  blocks,
  calls,
  add,
  close,
}: {
  blocks: Block[]
  calls: Call[]
  add: (b: Block) => void
  close: () => void
}) {
  const [month, setMonth] = useState(9)
  const [start, setStart] = useState('')
  const [last, setLast] = useState('')
  const [note, setNote] = useState('')
  const end = last || start
  const date = new Date(2026, month, 1)
  const booked = [
    ...calls,
    ...(calls.length
      ? [
          { name: 'Ananya Rao', day: '2026-10-21', at: '6:00 PM', type: 'Voice' },
          { name: 'Mamaearth', day: '2026-10-22', at: '2:00 PM', type: 'Video' },
        ]
      : []),
  ].filter((c) => c.day >= start && c.day <= end)
  const overlap = blocks.some((b) => b.start <= end && b.end >= start)
  const count = (Date.parse(end) - Date.parse(start)) / 86400000 + 1
  return (
    <Overlay soft={false} onClose={close}>
      <div className="panel calendar">
        <button aria-label="Close" className="close" onClick={close}>
          <X size={18} />
        </button>
        <h2 id="dialog-title">Add unavailable days</h2>
        <p>Pick the days you’re not available. No one can book you on these days.</p>
        <div className="panel month">
          <header>
            <button aria-label="Previous month" disabled={month === 9} onClick={() => setMonth(month - 1)}>
              <ChevronLeft size={16} />
            </button>
            <strong>{date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</strong>
            <button aria-label="Next month" onClick={() => setMonth(month + 1)}>
              <ChevronRight size={16} />
            </button>
          </header>
          <div className="date-grid">
            {days.map((day) => (
              <small key={day}>{day.slice(0, 2)}</small>
            ))}
            {Array.from({ length: (date.getDay() + 6) % 7 }, (_, i) => (
              <span key={'pad' + i} />
            ))}
            {Array.from({ length: new Date(2026, month + 1, 0).getDate() }, (_, i) => {
              const day = new Date(Date.UTC(2026, month, i + 1)).toISOString().slice(0, 10)
              const disabled = day < '2026-10-12' || blocks.some((b) => day >= b.start && day <= b.end)
              return (
                <button
                  key={day}
                  disabled={disabled}
                  aria-label={displayDate(day)}
                  className={
                    (day === start ? 'first ' : '') +
                    (day === end ? 'last ' : '') +
                    (day > start && day < end ? 'inside' : '')
                  }
                  onClick={() => {
                    if (!start || last || day < start) {
                      setStart(day)
                      setLast('')
                    } else setLast(day)
                  }}
                >
                  {i + 1}
                </button>
              )
            })}
          </div>
          {blocks.map((b) => (
            <small key={b.start}>
              {blockLabel(b)} is already unavailable {b.note && '(' + b.note + ')'}
            </small>
          ))}
        </div>
        {start && (
          <div className="selection">
            <CalendarDays size={14} /> {displayDate(start)} {start !== end && ' – ' + displayDate(end)} ·{' '}
            {count} day{count !== 1 ? 's' : ''} unavailable
          </div>
        )}
        {overlap && <p role="alert">Your selection includes days that are already unavailable.</p>}
        <label>
          Note for yourself (optional)
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Goa shoot"
            maxLength={80}
          />
        </label>
        {!!booked.length && (
          <div className="warning">
            <strong>
              <TriangleAlert size={14} /> {booked.length} booked call{booked.length > 1 ? 's' : ''} fall on
              these days
            </strong>
            {booked.map((c) => (
              <p key={c.name + c.day}>
                <b>{c.name}</b>　{displayDate(c.day)} · {c.at} · {c.type}
              </p>
            ))}
            These calls stay booked. If you can’t make them, cancel from Upcoming — they’ll get your booking
            link to pick another time.
          </div>
        )}
        <footer>
          <button className="outline" onClick={close}>
            Cancel
          </button>
          <button
            className="dark"
            disabled={!start || overlap}
            onClick={() => add({ start, end, note: note.trim() })}
          >
            Add unavailable days
          </button>
        </footer>
      </div>
    </Overlay>
  )
}

