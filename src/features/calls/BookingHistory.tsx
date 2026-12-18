import { useState } from 'react'
import { ChevronDown, History, Phone, Search, Video } from 'lucide-react'
import { callKey, displayDate, type BookingData, type Call } from '../bookings/schedule'
import { pastBookings } from '../bookings/bookings'
import { CallerAvatar } from './callDetails'

export function BookingHistory({ data, completed }: { data: BookingData; completed: Call[] }) {
  const entries = pastBookings(data, completed)
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const query = search.trim().toLowerCase()
  const visible = entries.filter(
    ({ call, status: result }) =>
      (!status || result === status) &&
      (call.name + ' #' + (call.booking?.id ?? '')).toLowerCase().includes(query),
  )
  return (
    <section className="panel call-card booking-history" aria-labelledby="history-title">
      <header>
        <h2 id="history-title">
          <History size={18} /> Booking history
        </h2>
        <span>
          {visible.length} of {entries.length}
        </span>
      </header>
      {!!entries.length && (
        <div className="history-tools">
          <label>
            <Search size={15} />
            <input
              type="search"
              aria-label="Search booking history"
              placeholder="Search name or booking ID"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <select
            aria-label="Filter booking history by status"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="">All statuses</option>
            {['Completed', 'Cancelled', 'Declined', 'Expired'].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </div>
      )}
      {visible.map(({ call, status: result, reason, note, share, refundedAmount }) => (
        <details key={callKey(call) + call.day + call.at} className="history-entry">
          <summary>
            <CallerAvatar call={call} />
            <span>
              <strong>{call.name}</strong>
              <span>
                {displayDate(call.day)}, {call.day.slice(0, 4)} · {call.at}
              </span>
              <span>
                {call.type === 'Video' ? <Video size={13} /> : <Phone size={13} />} {call.type} ·{' '}
                {call.duration} min · {call.price}
              </span>
            </span>
            <span className={'history-status ' + result.toLowerCase()}>{result}</span>
            <ChevronDown size={16} />
          </summary>
          <div className="history-body">
            {call.booking ? (
              <p>
                Booking #{call.booking.id.slice(0, 8).toUpperCase()} · {call.booking.timezone}
              </p>
            ) : (
              <p>Sample booking · IST</p>
            )}
            {result === 'Completed' && call.booking && (
              <p>
                {call.creatorJoinedAt != null ? 'You joined this call.' : 'No join recorded for this call.'}
              </p>
            )}
            {result === 'Expired' && <p>The response deadline passed.</p>}
            {result === 'Cancelled' && <p>You cancelled this call.</p>}
            {reason && (
              <p>
                {reason}
                {refundedAmount && ' · Refunded ' + refundedAmount}
              </p>
            )}
            {note && <p>Note · {note}</p>}
            {share && <p>Booking link included</p>}
            {'message' in call && typeof call.message === 'string' && call.message && (
              <p>Guest message · {call.message}</p>
            )}
          </div>
        </details>
      ))}
      {!visible.length && <p>{entries.length ? 'No bookings match these filters.' : 'No past calls yet.'}</p>}
    </section>
  )
}

