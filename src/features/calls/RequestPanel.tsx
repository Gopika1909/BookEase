import { useState } from 'react'
import { CalendarDays, Clock, CreditCard, X } from 'lucide-react'
import { Overlay } from '../../components/ui'
import { guestHistory, overlappingRequests, responseTime } from '../bookings/bookings'
import { displayDate, type BookingData, type Declined, type Request } from '../bookings/schedule'
import { CallerAvatar, kind, when } from './callDetails'

export function ConflictHint({ request, pending }: { request: Request; pending: Request[] }) {
  const count = request.booking ? overlappingRequests(request, pending).length : request.competing
  if (!count) return null
  return (
    <small className="conflict-hint">
      <Clock size={12} />
      {request.booking ? 'Accepting this will decline ' : ''}
      {count} other {count === 1 ? 'request' : 'requests'} for this time
      {!request.booking && ' · the first one you accept gets the slot'}
    </small>
  )
}

export function RequestPanel({
  request: r,
  data,
  close,
  decline,
  accept,
}: {
  request: Request
  data: BookingData
  close: () => void
  decline: () => void
  accept: () => void
}) {
  const first = r.name.split(' ')[0]
  return (
    <Overlay soft={false} onClose={close}>
      <section className="drawer">
        <button className="close" aria-label="Close request" onClick={close}>
          <X size={18} />
        </button>
        <div className="fan-title">
          <CallerAvatar call={r} />
          <div>
            <h2 id="dialog-title">{r.name}</h2>
            <p>
              {r.handle}
              {!r.booking && ' · Fan since Aug 2026'}
            </p>
            <small>{guestHistory(r, data)}</small>{' '}
            <span className="expiry">
              <Clock size={12} /> Respond in {responseTime(r) || r.deadline}
            </span>
          </div>
        </div>
        <div className="request-line">
          {kind(r)}
          <div>
            Call
            <strong>
              {r.type} call · {r.duration} min
            </strong>
          </div>
        </div>
        <div className="request-line">
          <CalendarDays size={16} />
          <div>
            When
            <strong>
              {when(r)} {r.booking?.timezone ?? 'IST'}
            </strong>
            <ConflictHint request={r} pending={data.pending} />
          </div>
        </div>
        <div className="request-line">
          <CreditCard size={16} />
          <div>
            {r.booking ? (
              <>
                Call price<strong>{r.price}</strong>
              </>
            ) : (
              <>
                Payment<strong>{r.price} paid</strong>
                <p>Held safely until you accept. Refunded to {first} automatically if you decline.</p>
              </>
            )}
          </div>
        </div>
        {r.message && (
          <div className="message">
            Message from {first}
            <p>“{r.message}”</p>
          </div>
        )}
        <footer>
          <button className="outline" onClick={decline}>
            Decline
          </button>
          <button className="dark" onClick={accept}>
            Accept
          </button>
        </footer>
      </section>
    </Overlay>
  )
}

export function Decline({
  request,
  close,
  confirm,
}: {
  request: Request
  close: () => void
  confirm: (d: Declined) => void
}) {
  const [reason, setReason] = useState('I’m not available then')
  const [note, setNote] = useState('')
  const [share, setShare] = useState(true)
  const first = request.name.split(' ')[0]
  const noteLimit = 300
  const [start, end] = request.at.split(' – ')
  const startTime = end && !/[AP]M$/.test(start) ? start + ' ' + end.slice(-2) : start
  return (
    <Overlay soft={false} onClose={close}>
      <section className="panel confirm decline">
        <button className="close" aria-label="Close" onClick={close}>
          <X size={16} />
        </button>
        <h2 id="dialog-title">Decline {first}’s request?</h2>
        <p>
          {displayDate(request.day)} · {startTime} · {request.type} · {request.duration} min · {request.price}
        </p>
        <h4>Reason</h4>
        {['I’m not available then', 'Not something I offer', 'Fully booked this week', 'Other'].map((r) => (
          <button className={r === reason ? 'dark' : 'outline'} key={r} onClick={() => setReason(r)}>
            {r}
          </button>
        ))}
        <label>
          Message for {first} <small>(optional)</small>
          <small>You can still say no. A short note on why helps.</small>
          <span className="decline-note">
            <textarea
              placeholder={
                'e.g. “So sorry ' + first + ', I’m travelling that day — would love to chat another time.”'
              }
              maxLength={noteLimit}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <span>
              {note.length} / {noteLimit}
            </span>
          </span>
        </label>
        {!request.booking && (
          <label className="share">
            <input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} />
            <span>
              Send my booking link so {first} can pick another time
              <small>They’ll see your open times for the next 30 days.</small>
            </span>
          </label>
        )}
        <div className="info">
          <CreditCard size={14} />{' '}
          {request.booking
            ? 'This booking will show as declined. The slot opens up for others.'
            : first + ' gets the ' + request.price + ' back automatically. The slot opens up for others.'}
        </div>
        <footer>
          <button className="outline" onClick={close}>
            Cancel
          </button>
          <button
            className="danger"
            onClick={() => confirm({ request, reason, note, share: !request.booking && share })}
          >
            Decline request
          </button>
        </footer>
      </section>
    </Overlay>
  )
}

