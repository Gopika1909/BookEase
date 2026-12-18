import { useEffect, useState } from 'react'
import type { CallSession } from './useCallSchedule'
import {
  Bell,
  CalendarDays,
  Check,
  ChevronRight,
  Clock,
  MoreHorizontal,
  Radio,
  X,
  Sparkles,
  Wallet,
} from 'lucide-react'
import {
  callKey,
  displayDate,
  requests as demoRequests,
  type BookingData,
  type Call,
  type Request,
  type Declined,
} from '../bookings/schedule'
import { guestHistory, overlappingRequests, responseTime } from '../bookings/bookings'
import { Overlay } from '../../components/ui'
import { BookingHistory } from './BookingHistory'
import { CallerAvatar, initial, kind, when } from './callDetails'
import { ConflictHint, Decline, RequestPanel } from './RequestPanel'
import './calls.css'

// Only the demo label stays at 8 min.
function bookingCountdown(item: CallSession) {
  return item.ready && !item.call.booking ? '8 min' : item.countdown
}

function liveMessage(call: Call) {
  if (call.creatorJoinedAt != null) return 'You can rejoin until the call ends.'
  return call.booking ? 'You haven’t joined this call yet.' : call.name.split(' ')[0] + ' is waiting for you.'
}

const demoBrands = ['Zomato', 'Lenskart']

function DemoCallSummary({ pendingFans, sessions }: { pendingFans: number; sessions: CallSession[] }) {
  const next = sessions[0]
  const count = (value: number) => String(value).padStart(2, '0')
  return (
    <section className="call-summary-stats" aria-label="Call overview">
      <div className="panel">
        <div>
          <Bell size={15} /> Needs your response
        </div>
        <strong>{count(pendingFans + demoBrands.length)}</strong>
        <small>
          {demoRequests.length} from fans · {demoBrands.length} from brands
        </small>
      </div>
      <div className="panel">
        <div>
          <CalendarDays size={15} /> Upcoming this week
        </div>
        <strong>{count(sessions.length + demoBrands.length)}</strong>
        {next && (
          <small className="next-call-time">
            Next: {next.date}, {next.start}
          </small>
        )}
      </div>
      <div className="panel">
        <div>
          <Wallet size={15} /> Earned from calls · Oct
        </div>
        <strong>₹24,300</strong>
        <small>+18% vs September</small>
      </div>
    </section>
  )
}

type Props = {
  data: BookingData
  update: (next: Partial<BookingData>) => void
  notify: (message: string, declinedKey?: string) => void
  go: (page: string) => void
  sessions: CallSession[]
  completed: Call[]
  join: (item: CallSession) => void
  hasBookings: boolean
  firstVisit: boolean
}
export function Calls({
  data,
  update,
  notify,
  go,
  sessions,
  completed,
  join,
  hasBookings,
  firstVisit,
}: Props) {
  const { calls, pending, declined } = data
  const [selected, setSelected] = useState<Request>()
  const [decline, setDecline] = useState<Request>()
  const [detailKey, setDetailKey] = useState<string>()
  const detail = sessions.find(({ call }) => callKey(call) === detailKey)
  const [cancel, setCancel] = useState<'all' | 'single'>()
  const upcomingCount = sessions.filter((item) => !item.live).length
  const [past, setPast] = useState(false)
  const [brands, setBrands] = useState(false)
  const [more, setMore] = useState<string>()
  const next = sessions[0]
  const showRefundSummary = !hasBookings && declined.some((item) => !item.request.booking)
  useEffect(() => {
    if (!more) return
    function outside(event: Event) {
      if (!(event.target as Element).closest('.call-options')) setMore(undefined)
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') setMore(undefined)
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [more])
  function resolve(request: Request, rejection?: Declined) {
    if (
      !pending.some((r) => callKey(r) === callKey(request)) ||
      (request.booking && request.booking.expiresAt <= Date.now())
    ) {
      setSelected(undefined)
      setDecline(undefined)
      notify('This request is no longer pending.')
      return
    }
    const competing = rejection ? [] : overlappingRequests(request, pending)
    // Only demo calls are prepaid.
    const refundedAmount = rejection && !request.booking ? request.price : undefined
    update({
      pending: pending.filter((r) => callKey(r) !== callKey(request) && !competing.includes(r)),
      declined: rejection
        ? [...declined, { ...rejection, refundedAmount }]
        : [
            ...declined,
            ...competing.map((other) => ({
              request: other,
              reason: 'Time slot filled',
              note: 'This time was booked by another guest.',
              share: false,
            })),
          ],
      ...(!rejection && {
        calls: [...calls, request].sort(
          (a, b) => a.day.localeCompare(b.day) || (a.booking?.startsAt ?? 0) - (b.booking?.startsAt ?? 0),
        ),
      }),
    })
    setSelected(undefined)
    setDecline(undefined)
    if (rejection) {
      const message = refundedAmount
        ? `Request declined · ${request.name.split(' ')[0]} is refunded ${refundedAmount}`
        : 'Request declined'
      notify(message, callKey(request))
    } else notify('Request accepted · Added to upcoming calls')
  }
  function cancelCalls() {
    // A call may have started since the dialog opened.
    const now = Date.now()
    const removed = sessions
      .filter((item) => (cancel === 'all' ? item.startsAt > now : item === detail))
      .map(({ call }) => call)
    if (!removed.length) {
      setCancel(undefined)
      return
    }
    const removedKeys = new Set(removed.map(callKey))
    update({
      calls: calls.filter((c) => !removedKeys.has(callKey(c))),
      cancelled: [...(data.cancelled ?? []), ...removed],
    })
    setDetailKey(undefined)
    setCancel(undefined)
    notify(cancel === 'all' ? 'All upcoming calls cancelled.' : 'Call cancelled.')
  }
  return (
    <>
      <header className="page-top">
        <div>
          <h1>Bookings</h1>
          <p>Manage 1:1 call requests from fans and brands, and your upcoming calls.</p>
        </div>
        <button className="outline" onClick={() => go(firstVisit ? 'booking-setup' : 'settings')}>
          <CalendarDays size={16} />
          {firstVisit ? 'Set up bookings' : 'Manage availability & Pricing'}
        </button>
      </header>
      <section className="stats">
        {['Total live streams', 'Total video calls', 'Total audio calls', 'Total bookings'].map((label) => (
          <div key={label}>
            <div>
              <Radio size={20} />
              <span>
                {label}
                <strong>1,000</strong>
              </span>
            </div>
            <p>
              ↗ +12 <span>from last week</span>
            </p>
          </div>
        ))}
      </section>
      <div className="calls-grid">
        <div>
          <div className="calls-toolbar">
            {hasBookings && (
              <button onClick={() => go('booking-page')}>
                Booking status <ChevronRight size={13} />
              </button>
            )}
            <button onClick={() => setPast(!past)}>
              {past ? 'Current calls' : 'Past calls'} <ChevronRight size={13} />
            </button>
          </div>
          {past ? (
            <BookingHistory data={data} completed={completed} />
          ) : (
            <>
              <div className="call-heading">
                <h3>
                  Needs your response <b>{pending.length}</b>
                </h3>
                <small>Unanswered requests expire after 48h, or 2h before the call.</small>
              </div>
              {!pending.length && <div className="panel call-card">No pending requests.</div>}
              {pending.map((r) => (
                <div className={'panel call-card' + (selected === r ? ' selected' : '')} key={callKey(r)}>
                  <div className="caller">
                    <CallerAvatar call={r} />
                    <div>
                      <strong>{r.name}</strong>{' '}
                      <span className="request-kind">
                        {kind(r)} {r.type} · {r.duration} min
                      </span>
                      <p>
                        {r.handle} · {guestHistory(r, data)}
                      </p>
                    </div>
                    <div>
                      <strong>{r.price}</strong>
                      <span className="expiry">
                        <Clock size={11} /> Respond in {responseTime(r) || r.deadline}
                      </span>
                    </div>
                  </div>
                  <p>
                    <CalendarDays size={14} /> {when(r)}
                  </p>
                  {showRefundSummary && r.message && <p className="guest-note">“{r.message}”</p>}
                  <ConflictHint request={r} pending={pending} />
                  <footer>
                    <button onClick={() => setSelected(r)}>
                      View details <ChevronRight size={13} />
                    </button>
                    <button className="outline" onClick={() => setDecline(r)}>
                      Decline
                    </button>
                    <button className="dark" onClick={() => resolve(r)}>
                      {showRefundSummary && <Check size={14} />}
                      Accept
                    </button>
                  </footer>
                </div>
              ))}
              <div className="call-heading upcoming-heading">
                <h3>
                  Upcoming <b>{sessions.length}</b>
                </h3>
              </div>
              <section className="panel upcoming">
                {sessions.map((item) => {
                  const { call, ready, live } = item
                  return (
                    <div className="call-row" key={callKey(call)}>
                      <div
                        className={item.date === 'Today' ? 'date-icon today' : 'date-icon'}
                        title={displayDate(call.day)}
                      >
                        {item.date === 'Today' ? item.date : item.date.slice(0, 3)}
                        <strong>{Number(call.day.slice(-2))}</strong>
                      </div>
                      <div className="call-summary">
                        <CallerAvatar call={call} />
                        <div>
                          <button className="call-name" onClick={() => setDetailKey(callKey(call))}>
                            {call.name}
                          </button>
                          <p>
                            {kind(call, 14)}
                            <span>
                              {call.at} · {call.type} · {call.duration} min · {call.price}
                            </span>
                          </p>
                        </div>
                      </div>
                      <div className="call-controls">
                        {ready ? (
                          <>
                            <span className={live ? 'running' : 'soon'}>
                              {live ? (
                                'Live'
                              ) : (
                                <>
                                  <Clock size={12} /> Starts in {bookingCountdown(item)}
                                </>
                              )}
                            </span>
                            <button className={live ? 'danger' : 'dark'} onClick={() => join(item)}>
                              {kind(call, 15)} {live ? 'Join now' : 'Join'}
                            </button>
                          </>
                        ) : (
                          <>
                            {item === next && item.date === 'Today' && (
                              <span>
                                <Clock size={12} /> Starts in {item.countdown}
                              </span>
                            )}
                            {(item !== next || item.date !== 'Today' || call.booking) && (
                              <button className="outline" onClick={() => setDetailKey(callKey(call))}>
                                Details
                              </button>
                            )}
                          </>
                        )}
                        <div className="call-options">
                          <button
                            aria-label={'More for ' + call.name}
                            aria-expanded={more === callKey(call)}
                            onClick={() => setMore(more === callKey(call) ? undefined : callKey(call))}
                          >
                            <MoreHorizontal size={16} />
                          </button>
                          {more === callKey(call) && (
                            <div className="panel call-actions">
                              <button
                                onClick={() => {
                                  setMore(undefined)
                                  setDetailKey(callKey(call))
                                }}
                              >
                                View call details
                              </button>
                              <button
                                onClick={() => {
                                  setMore(undefined)
                                  setDetailKey(callKey(call))
                                  setCancel('single')
                                }}
                              >
                                Cancel call
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
                {!sessions.length && <p>No upcoming calls.</p>}
              </section>
              {upcomingCount > 0 && (
                <button className="danger cancel-all" onClick={() => setCancel('all')}>
                  Cancel all upcoming calls
                </button>
              )}
            </>
          )}
        </div>
        <aside>
          {showRefundSummary && <DemoCallSummary pendingFans={pending.length} sessions={sessions} />}
          {next && Number.isFinite(next.startsAt) && (
            <div className="next-call">
              <div>
                <b>{next.live ? 'Live now' : 'Next call'}</b>
                <span>{next.live ? next.started || 'Just started' : 'in ' + bookingCountdown(next)}</span>
              </div>
              <div className="fan-title">
                {initial(next.call.name)}
                <div>
                  <h3>{next.call.name}</h3>
                  <p>
                    {next.date} · {next.start} · {next.call.type} · {next.call.duration}&nbsp;min
                  </p>
                </div>
              </div>
              <button
                className={next.live ? 'danger' : next.ready ? 'ready' : ''}
                disabled={!next.ready}
                onClick={() => join(next)}
              >
                {next.live ? 'Join now' : next.ready ? 'Join call' : 'Opens at ' + next.opens}
              </button>
              <small>
                {next.live
                  ? liveMessage(next.call)
                  : next.ready
                    ? 'Check your ' +
                      (next.call.type === 'Video' ? 'camera and mic' : 'mic') +
                      ' in the lobby before ' +
                      next.call.name.split(' ')[0] +
                      ' joins.'
                    : 'You can join 10 minutes before the call.'}
              </small>
            </div>
          )}
          <button className="panel fans" aria-expanded={brands} onClick={() => setBrands(!brands)}>
            <Sparkles size="1.2em" />
            Your AI agent spoke with 2 brands — Zomato and Lenskart
            <span>
              {brands ? 'Hide' : 'View all'} <ChevronRight size="1em" />
            </span>
          </button>
          {brands && (
            <div className="panel call-card">
              <h3>Brand calls</h3>
              {demoBrands.map((brand) => (
                <p key={brand}>{brand}</p>
              ))}
            </div>
          )}
        </aside>
      </div>
      {selected && !decline && (
        <RequestPanel
          request={selected}
          data={data}
          close={() => setSelected(undefined)}
          decline={() => setDecline(selected)}
          accept={() => resolve(selected)}
        />
      )}
      {decline && (
        <Decline
          request={decline}
          close={() => setDecline(undefined)}
          confirm={(result) => resolve(decline, result)}
        />
      )}
      {detail && !cancel && (
        <Overlay soft={false} onClose={() => setDetailKey(undefined)}>
          <section className="panel confirm">
            <button className="close" onClick={() => setDetailKey(undefined)} aria-label="Close">
              <X />
            </button>
            <h2 id="dialog-title">{detail.call.name}</h2>
            <p>
              {when(detail.call)} {detail.call.booking?.timezone} · {detail.call.type} ·{' '}
              {detail.call.duration} min
            </p>
            {!detail.ready && <p>You can join 10 minutes before the call.</p>}
            <footer>
              <button className="outline" onClick={() => setCancel('single')}>
                Cancel call
              </button>
              <button
                className={detail.live ? 'danger' : 'dark'}
                disabled={!detail.ready}
                onClick={() => {
                  setDetailKey(undefined)
                  join(detail)
                }}
              >
                {detail.live ? 'Join now' : 'Join call'}
              </button>
            </footer>
          </section>
        </Overlay>
      )}
      {cancel && (cancel === 'all' || detail) && (
        <Overlay soft={false} onClose={() => setCancel(undefined)}>
          <section className="panel confirm">
            <h2 id="dialog-title">{cancel === 'all' ? 'Cancel all upcoming calls?' : 'Cancel this call?'}</h2>
            {cancel === 'all' ? (
              <p>
                {upcomingCount > 0
                  ? `This will cancel ${upcomingCount} upcoming ${upcomingCount === 1 ? 'call' : 'calls'}. Live calls and pending requests will stay unchanged.`
                  : 'There are no upcoming calls left to cancel.'}
              </p>
            ) : (
              <p>{detail?.call.name}’s call will be removed from your calendar.</p>
            )}
            <footer>
              <button className="outline" onClick={() => setCancel(undefined)}>
                Go back
              </button>
              <button className="danger" disabled={cancel === 'all' && !upcomingCount} onClick={cancelCalls}>
                Confirm cancellation
              </button>
            </footer>
          </section>
        </Overlay>
      )}
    </>
  )
}

