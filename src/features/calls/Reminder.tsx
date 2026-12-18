import { useLayoutEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { CalendarDays, Clock, Phone, X } from 'lucide-react'
import { Overlay } from '../../components/ui'
import type { Call } from '../bookings/schedule'
import type { CallSession } from './useCallSchedule'
import { initial, kind } from './callDetails'

function CallNotice({
  item,
  close,
  secondary,
  primary,
}: {
  item: CallSession
  close: () => void
  secondary: () => void
  primary: () => void
}) {
  const { call, live } = item
  const first = call.name.split(' ')[0]
  const [host, setHost] = useState<HTMLDialogElement | null>(null)
  useLayoutEffect(() => {
    // Open modals block clicks outside the dialog.
    const dashboard = document.querySelector('.dashboard')!
    const sync = () =>
      setHost(Array.from(dashboard.querySelectorAll<HTMLDialogElement>('dialog[open]')).at(-1) ?? null)
    const observer = new MutationObserver(sync)
    observer.observe(dashboard, { subtree: true, childList: true, attributeFilter: ['open'] })
    sync()
    return () => observer.disconnect()
  }, [])
  useLayoutEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (host && !(event.target as Element).closest('.call-notice')) return
      event.preventDefault()
      close()
    }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [host, close])

  const notice = (
    <section className="panel call-notice" role="dialog" aria-labelledby="notice-title">
      <button type="button" className="close" aria-label="Close reminder" onClick={close}>
        <X size={16} />
      </button>
      <div className="fan-title">
        {initial(call.name)}
        <div>
          {live ? (
            <div className="notice-status">
              <small className="running">Live now</small>
              {item.started && <span>{item.started}</span>}
            </div>
          ) : (
            <small>Starts in {item.countdown}</small>
          )}
          <h2 id="notice-title" aria-live={live ? 'assertive' : 'polite'} aria-atomic="true">
            {live
              ? call.booking
                ? `Your call with ${first} has started`
                : `${first} is waiting — your call has started`
              : `Your call with ${first} is coming up`}
          </h2>
          <p>
            {call.name} · {call.type} · {call.duration} min
          </p>
        </div>
      </div>
      <footer>
        <button type="button" className="outline" onClick={secondary}>
          {live ? 'Dismiss' : item.remindAtStart ? 'Remind at start' : 'Remind me in 5 min'}
        </button>
        <button type="button" className={live ? 'danger' : 'dark'} onClick={primary}>
          {kind(call)} {live ? 'Join now' : 'Open lobby'}
        </button>
      </footer>
    </section>
  )
  return host ? createPortal(notice, host) : notice
}

export function Reminder({
  item,
  dismiss,
  join,
}: {
  item: CallSession
  dismiss: (item: CallSession, snooze?: boolean) => void
  join: (item: CallSession) => void
}) {
  const { call, live } = item
  const [lobby, setLobby] = useState(false)
  if (live || !lobby)
    return (
      <CallNotice
        item={item}
        close={() => dismiss(item)}
        secondary={() => dismiss(item, !live)}
        primary={() => (live ? join(item) : setLobby(true))}
      />
    )
  const close = () => setLobby(false)
  return (
    <Overlay soft={false} titleId="reminder-title" onClose={close}>
      <section className="panel confirm reminder">
        <button className="close" aria-label="Close lobby" onClick={close}>
          <X size={18} />
        </button>
        <span className="soon" role="status">
          <Clock size={14} /> Starts in {item.countdown}
        </span>
        <h2 id="reminder-title">Call lobby</h2>
        <div className="lobby-message">
          {item.ready ? 'You can join now.' : 'You can join 10 minutes before the call.'}
        </div>
        <div className="fan-title">
          {initial(call.name)}
          <div>
            <strong>{call.name}</strong>
            <div>
              {kind(call)} {call.type} call · {call.duration} min
            </div>
          </div>
        </div>
        <p>
          <CalendarDays size={15} /> {item.date} · {call.at} {item.zone}
        </p>
        <footer>
          <button className="outline" onClick={close}>
            Back
          </button>
          <button className="dark" disabled={!item.ready} onClick={() => join(item)}>
            {kind(call)} Join call
          </button>
        </footer>
      </section>
    </Overlay>
  )
}

export function CallDialog({ call, close }: { call: Call; close: () => void }) {
  return (
    <Overlay soft={false} titleId="call-title" onClose={close}>
      <section className="panel confirm">
        <h2 id="call-title">
          {kind(call)} {call.name}
        </h2>
        <p>Demo call · {call.duration} min</p>
        <footer>
          <button className="danger" onClick={close}>
            <Phone size={16} /> End call
          </button>
        </footer>
      </section>
    </Overlay>
  )
}

