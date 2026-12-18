import { useState, type FormEvent } from 'react'
import {
  ArrowLeft,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Globe,
  Phone,
  Video,
  X,
} from 'lucide-react'
import { availableDays, type bookingHistory, callOptions, callPrices, hour } from './bookings'
import { displayDate, initial, time, type BookingData, type Request } from './schedule'
import './booking-page.css'

type Props = {
  data: BookingData
  name: string
  entries: ReturnType<typeof bookingHistory>
  submit: (request: Request) => void
  back: () => void
}

const descriptions = {
  Pending: 'Your request was sent. The creator needs to confirm your time.',
  Confirmed: 'Your request was accepted. Your call is booked.',
  Completed: 'The scheduled call has ended.',
  Declined: 'The creator declined this request. You can request another time.',
  Cancelled: 'The creator cancelled this call. You can book another time.',
  Expired: 'The creator did not respond in time. You can request another slot.',
}

export function BookingPage({ data, name, entries, submit, back }: Props) {
  const [historyOpen, setHistoryOpen] = useState(entries.length > 0)
  const showHistory = historyOpen && entries.length > 0
  function switchView(history: boolean) {
    setHistoryOpen(history)
    window.scrollTo(0, 0)
  }
  return (
    <main className="dashboard public-page">
      <div className="booking-window">
        <nav>
          <button onClick={back}>
            <ArrowLeft size={16} /> Back to Bookings
          </button>
          {!!entries.length && (
            <button onClick={() => switchView(!showHistory)}>
              {showHistory ? 'Book another call' : 'My bookings (' + entries.length + ')'}
            </button>
          )}
        </nav>
        {showHistory ? (
          <section className="panel booking-receipt">
            <h1>Booking status</h1>
            <p>Your calls with {name}</p>
            <div aria-live="polite">
              {entries.map(({ call, booking, status, note }) => {
                const Icon =
                  status === 'Confirmed' || status === 'Completed'
                    ? Check
                    : status === 'Pending' || status === 'Expired'
                      ? Clock
                      : X
                return (
                  <article key={booking.id}>
                    <header>
                      <span className={'booking-status ' + status.toLowerCase()}>
                        <Icon size={15} />
                        {status}
                      </span>
                      <small>#{booking.id.slice(0, 8).toUpperCase()}</small>
                    </header>
                    <p>{descriptions[status]}</p>
                    <div className="booking-facts">
                      <div>
                        <CalendarDays size={17} />
                        <strong>
                          {displayDate(call.day)}, {call.day.slice(0, 4)}
                        </strong>
                      </div>
                      <div>
                        <Clock size={17} />
                        {call.at} · {booking.timezone}
                      </div>
                      <div>
                        {call.type === 'Video' ? <Video size={17} /> : <Phone size={17} />}
                        {call.type} call · {call.duration} min · {call.price}
                      </div>
                    </div>
                    {note && (
                      <p>
                        Message from {name}: {note}
                      </p>
                    )}
                  </article>
                )
              })}
            </div>
          </section>
        ) : (
          <BookingForm
            name={name}
            data={data}
            submit={(request) => {
              submit(request)
              switchView(true)
            }}
          />
        )}
      </div>
    </main>
  )
}

function BookingForm({ data, name, submit }: Pick<Props, 'data' | 'name' | 'submit'>) {
  const [option, setOption] = useState(0)
  const [day, setDay] = useState('')
  const [selected, setSelected] = useState<number>()
  const [error, setError] = useState('')
  const { duration, type } = callOptions[option]
  const schedule = data.schedule ?? initial
  const dates = availableDays(data, duration)
  const index = Math.max(
    0,
    dates.findIndex((item) => item.day === day),
  )
  const current = dates[index]
  const first = Math.floor(index / 4) * 4
  const prices = callPrices(schedule).map((price) => '₹' + price.toLocaleString('en-IN'))
  function chooseDay(date: string) {
    setDay(date)
    setSelected(undefined)
    setError('')
  }
  function book(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fields = new FormData(e.currentTarget)
    const guest = String(fields.get('guest')).trim()
    if (!guest) return setError('Enter your name.')
    const slot = availableDays(data, duration)
      .find((item) => item.day === current?.day)
      ?.slots.find((s) => s.startsAt === selected)
    if (!slot) return setError('Choose an available time for your call.')
    const createdAt = Date.now()
    const id = crypto.randomUUID()
    const expiresAt = Math.min(createdAt + 48 * hour, slot.startsAt - 2 * hour)
    const request: Request = {
      name: guest,
      day: slot.day,
      at: time(slot.minutes) + ' – ' + time(slot.minutes + duration),
      type,
      duration,
      price: prices[option],
      message: String(fields.get('message')).trim(),
      handle: '#' + id.slice(0, 8).toUpperCase(),
      history: 'Booking request',
      deadline: Math.ceil((expiresAt - createdAt) / hour) + 'h',
      booking: { id, createdAt, startsAt: slot.startsAt, timezone: schedule.timezone, expiresAt },
    }
    try {
      submit(request)
    } catch {
      setError('Your request could not be saved. Please try again.')
    }
  }
  return (
    <form className="panel booking-form" onSubmit={book}>
      <h1>Book a call with {name}</h1>
      <p>Choose a time and send a request for approval.</p>
      <div className="booking-options">
        {callOptions.map((call, i) => (
          <button
            type="button"
            key={call.type}
            aria-pressed={option === i}
            onClick={() => {
              setOption(i)
              chooseDay(day)
            }}
          >
            {i === 0 ? <Video size={18} /> : <Phone size={18} />} {call.type} call
            <small>
              {call.duration} min · {prices[i]}
            </small>
          </button>
        ))}
      </div>
      <div className="booking-dates">
        <h2>Choose a date</h2>
        <span>
          <Globe size={14} /> {schedule.timezone}
        </span>
      </div>
      {current ? (
        <>
          <div className="date-strip">
            <button
              type="button"
              disabled={!first}
              aria-label="Earlier dates"
              onClick={() => chooseDay(dates[first - 4].day)}
            >
              <ChevronLeft size={18} />
            </button>
            {dates.slice(first, first + 4).map(({ day: date }) => (
              <button
                type="button"
                key={date}
                aria-pressed={current.day === date}
                onClick={() => chooseDay(date)}
              >
                <small>{displayDate(date).slice(0, 3)}</small>
                {displayDate(date, false)}
              </button>
            ))}
            <button
              type="button"
              aria-label="Later dates"
              disabled={first + 4 >= dates.length}
              onClick={() => chooseDay(dates[first + 4].day)}
            >
              <ChevronRight size={18} />
            </button>
          </div>
          <h2>Available times</h2>
          <div className="booking-times">
            {current.slots.map((slot) => (
              <button
                type="button"
                key={slot.startsAt}
                aria-pressed={selected === slot.startsAt}
                onClick={() => {
                  setSelected(slot.startsAt)
                  setError('')
                }}
              >
                {time(slot.minutes)}
              </button>
            ))}
          </div>
          <label>
            Your name
            <input name="guest" required maxLength={60} autoComplete="name" placeholder="Full name" />
          </label>
          <label>
            Message (optional)
            <input name="message" maxLength={200} placeholder="What would you like to talk about?" />
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="dark" disabled={!current.slots.some((s) => s.startsAt === selected)}>
            Request booking
          </button>
        </>
      ) : (
        <p>No times available for this call. Please check back later.</p>
      )}
    </form>
  )
}

