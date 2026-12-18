import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Globe,
  Handshake,
  House,
  Menu,
  MessageCircleMore,
  Wallet,
  X,
  Zap,
} from 'lucide-react'
import { accountFor } from '../account/accounts'
import './dashboard.css'
import { Availability } from '../availability/Availability'
import { Calls } from '../calls/Calls'
import { CallDialog, Reminder } from '../calls/Reminder'
import { useCallSchedule, type CallSession } from '../calls/useCallSchedule'
import { callKey, initial, previousCalls, requests, upcoming, type BookingData } from '../bookings/schedule'
import { BookingPage } from '../bookings/BookingPage'
import { bookingHistory } from '../bookings/bookings'
import { Overlay } from '../../components/ui'
import { BookingSetup } from './BookingSetup'

function AnalyticsIcon({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M1 21h22M4 21v-9h5v9M9 12V7h6v14M15 7V2h5v19" />
    </svg>
  )
}

function SchedulingIcon({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="5" y="4" width="17" height="14" rx="0.8" />
      <path d="M5 7H2v14h17v-3M5 13l5-5 4.5 4.5 2.5-2.5 5 5" />
      <circle cx="17" cy="7.5" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  )
}

const sections = [
  {
    title: 'Overview',
    items: [
      ['Home', House, 'home'],
      ['Bookings', CalendarDays, 'bookings'],
      ['Messages', MessageCircleMore],
      ['Analytics', AnalyticsIcon],
    ],
  },
  {
    title: 'Main',
    items: [
      ['Brands & Work', Handshake],
      ['DM Automation', Zap],
      ['Scheduling Posts', SchedulingIcon],
    ],
  },
  {
    title: 'More',
    items: [
      ['Wallet & Earnings', Wallet],
      ['Learn & Earn', BookOpen],
    ],
  },
] as const

type DashboardProps = {
  id: string
  screen: string
  logout: () => void
  blockNavigation: RefObject<((target: string) => boolean) | null>
}

export function Dashboard({ id, screen: page, logout, blockNavigation }: DashboardProps) {
  const key = 'bookease:bookings:' + id
  function readBookings(): BookingData | null {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  }
  const [data, setData] = useState<BookingData>(
    () =>
      readBookings() ?? {
        calls: upcoming,
        previousCalls,
        pending: requests,
        declined: [],
      },
  )
  const [menu, setMenu] = useState(false)
  const [account, setAccount] = useState(false)
  const [toast, setToast] = useState('')
  const [undo, setUndo] = useState<{ key: string; index: number }>()
  const [dirty, setDirty] = useState(false)
  const [leaving, setLeaving] = useState('')
  const [saving, setSaving] = useState(false)
  const historyEntries = bookingHistory(data)
  const previewPage = historyEntries.length || page === 'booking-page' ? undefined : page
  const { sessions, completed, reminder, dismiss, joinPreview } = useCallSchedule(data, previewPage, id)
  const [joinedKey, setJoinedKey] = useState<string>()
  const joined = sessions.find(({ call, ready }) => ready && callKey(call) === joinedKey)
  const form = useRef<HTMLFormElement>(null)
  const profile = accountFor(id)?.profile
  const name = profile ? profile.first + ' ' + profile.last : 'Creator'
  const accountLabel = id.includes('@')
    ? id
    : profile?.username
      ? '@' + profile.username
      : id.startsWith('sms:')
        ? 'Mobile sign-in'
        : 'Demo account'
  const initials = (text: string) =>
    text
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2)
  const showCalls = page === 'calls' || page === 'live' || page === 'bookings'
  const switching =
    page === 'pricing' ? leaving === 'settings' || leaving === 'availability' : leaving === 'pricing'
  const section = page === 'pricing' ? 'pricing' : 'availability'
  const nextTab = leaving === 'pricing' ? 'Pricing' : 'Availability'
  const currentTab = page === 'pricing' ? 'Pricing' : 'Availability'
  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key !== key || !event.newValue) return
      setData(JSON.parse(event.newValue))
      setUndo(undefined)
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [key])
  useEffect(() => {
    const deadline = Math.min(...data.pending.map((r) => r.booking?.expiresAt ?? Infinity))
    if (!Number.isFinite(deadline)) return
    const timer = window.setTimeout(
      () => {
        const current = readBookings() ?? data
        const expired = current.pending.filter((r) => r.booking && r.booking.expiresAt <= Date.now())
        if (!expired.length) return
        saveBookings({
          ...current,
          pending: current.pending.filter((r) => !expired.includes(r)),
          expired: [...(current.expired ?? []), ...expired],
        })
      },
      Math.max(0, deadline - Date.now()),
    )
    return () => window.clearTimeout(timer)
  }, [data, key])
  useLayoutEffect(() => {
    if (!dirty) return
    // Preserve unsaved edits on browser Back.
    blockNavigation.current = (target) => {
      if (target === page) return false
      history.pushState(null, '', '#' + page)
      if (!saving) setLeaving(target)
      return true
    }
    return () => {
      blockNavigation.current = null
    }
  }, [blockNavigation, dirty, page, saving])
  useEffect(() => {
    if (!toast) return
    const timeout = setTimeout(
      () => {
        setToast('')
        setUndo(undefined)
      },
      undo ? 7000 : 3600,
    )
    return () => clearTimeout(timeout)
  }, [toast, undo])
  function saveBookings(next: BookingData) {
    localStorage.setItem(key, JSON.stringify(next))
    setData(next)
  }
  function update(changes: Partial<BookingData>) {
    saveBookings({ ...(readBookings() ?? data), ...changes })
  }
  function undoDecline() {
    if (!undo) return
    const current = readBookings() ?? data
    const decision = current.declined.find((item) => callKey(item.request) === undo.key)
    setUndo(undefined)
    if (!decision || (decision.request.booking && decision.request.booking.expiresAt <= Date.now())) {
      setToast('This request can no longer be restored.')
      return
    }
    const pending = [...current.pending]
    pending.splice(undo.index, 0, decision.request)
    saveBookings({ ...current, pending, declined: current.declined.filter((item) => item !== decision) })
    setToast('')
  }
  function go(target: string, force = false) {
    setMenu(false)
    setAccount(false)
    if (saving && !force) return
    if (dirty && !force) return setLeaving(target)
    // hashchange can fire before React clears dirty.
    blockNavigation.current = null
    if (undo) {
      setUndo(undefined)
      setToast('')
    }
    setDirty(false)
    setLeaving('')
    if (target === 'logout') logout()
    else location.hash = target === 'landing' ? '' : target
  }
  function join(item: CallSession) {
    const now = Date.now()
    if (!item.ready || item.endsAt <= now) return
    const target = callKey(item.call)
    if (item.call.creatorJoinedAt == null) {
      if (item.call.booking) {
        const calls = data.calls.map((call) =>
          callKey(call) === target ? { ...call, creatorJoinedAt: now } : call,
        )
        update({ calls })
      } else joinPreview(now)
    }
    setJoinedKey(target)
    if (page === 'home' && !item.live) go('calls')
  }
  const link = location.origin + location.pathname + '#booking-page'
  const sidebar = (
    <aside className={'sidebar' + (menu ? ' open' : '')}>
      <div className="wordmark">
        <i />
        Creators.app
        <button onClick={() => setMenu(false)} aria-label="Close menu">
          <X />
        </button>
      </div>
      <div className="nav-label">Your website</div>
      <button className="site-link creator-link" onClick={() => go('website')}>
        <span className="initials">{initials(name)}</span>
        <span>
          {profile ? (
            <>
              creators.app/
              <wbr />
              {profile.username}
            </>
          ) : (
            'Your website'
          )}
        </span>
        <ChevronRight size={16} />
      </button>
      {sections.map((group) => (
        <div key={group.title}>
          <div className="nav-label">{group.title}</div>
          {group.items.map(([label, Icon, target]) => (
            <button
              key={label}
              disabled={!target}
              className={'nav-item' + (target === (page === 'home' ? 'home' : 'bookings') ? ' active' : '')}
              onClick={() => target && go(target)}
            >
              <Icon size={16} />
              {label}
              {label === 'Brands & Work' && <small>3</small>}
            </button>
          ))}
        </div>
      ))}
      <div className="user-panel">
        {account && (
          <div className="account-menu panel">
            <button onClick={() => go('profile')}>Edit profile</button>
            <button onClick={() => go('logout')}>Log out</button>
          </div>
        )}
        <button className="site-link" onClick={() => setAccount(!account)} aria-expanded={account}>
          {profile?.photo ? (
            <img src={profile.photo} alt="" />
          ) : (
            <span className="initials">{initials(name)}</span>
          )}
          <span>
            {name}
            <small title={accountLabel}>{accountLabel}</small>
          </span>
          <span>
            <ChevronUp size={16} />
            <ChevronDown size={16} />
          </span>
        </button>
      </div>
    </aside>
  )
  if (page === 'booking-page')
    return (
      <BookingPage
        name={name}
        data={data}
        entries={historyEntries}
        back={() => go('bookings')}
        submit={(request) => update({ pending: [request, ...data.pending] })}
      />
    )
  let content: ReactNode
  if (['availability', 'settings', 'pricing'].includes(page))
    content = (
      <Availability
        key={page}
        form={form}
        schedule={data.schedule || initial}
        tab={page}
        go={go}
        invalid={() => setLeaving('')}
        back={() => go('bookings')}
        onDirty={setDirty}
        saving={saving}
        save={(schedule) => {
          setSaving(true)
          window.setTimeout(() => {
            update({ schedule })
            setDirty(false)
            setSaving(false)
            setToast(currentTab + ' saved · Your booked calls stay as they are')
            if (leaving) go(leaving, true)
          }, 650)
        }}
        calls={data.calls}
      />
    )
  else if (page === 'home')
    content = (
      <>
        <h1>Good afternoon{profile && ', ' + profile.first}</h1>
        <p>Here’s what’s happening with your page today.</p>
        <div className="skeleton">
          {[0, 1, 2, 3, 4, 5].map((n) => (
            <div className="panel" key={n}>
              <i />
              <i />
              {n > 3 && (
                <>
                  <i />
                  <i />
                  <i />
                </>
              )}
            </div>
          ))}
        </div>
      </>
    )
  else if (showCalls)
    content = (
      <Calls
        key={page}
        data={data}
        firstVisit={page === 'bookings' && !data.schedule && !historyEntries.length}
        hasBookings={!!historyEntries.length}
        update={update}
        notify={(message, declinedKey) => {
          setToast(message)
          const index = data.pending.findIndex((r) => callKey(r) === declinedKey)
          setUndo(declinedKey && index >= 0 ? { key: declinedKey, index } : undefined)
        }}
        go={go}
        sessions={sessions}
        completed={completed}
        join={join}
      />
    )
  else content = <BookingSetup start={() => go('availability')} />
  return (
    <div className="dashboard">
      {menu && <button className="shade" aria-label="Dismiss menu" onClick={() => setMenu(false)} />}
      {sidebar}
      <main className={'dash-main ' + (['settings', 'pricing'].includes(page) ? 'availability' : page)}>
        <button className="mobile-menu" aria-label="Open menu" onClick={() => setMenu(true)}>
          <Menu /> Creators.app
        </button>
        {content}
      </main>
      {['availability', 'settings', 'pricing'].includes(page) && (
        <div className="floating-link">
          <Globe size={15} />
          <div>
            Your booking page<strong>{profile ? 'creator.link/' + profile.username : link}</strong>
          </div>
          <button
            className="outline"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link)
                setToast('Booking link copied')
              } catch {
                window.prompt('Copy your booking link', link)
              }
            }}
          >
            Copy
          </button>
          <button className="dark" onClick={() => go('booking-page')}>
            <ArrowUpRight size={15} />
            Open
          </button>
        </div>
      )}
      {toast && (
        <div role="status" aria-atomic="true" className={undo ? 'toast decline-toast' : 'toast'}>
          <Check key={toast} size={16} aria-hidden="true" />
          <span>{toast}</span>
          {undo && <button onClick={undoDecline}>Undo</button>}
        </div>
      )}
      {leaving && (
        <Overlay soft={false} onClose={() => !saving && setLeaving('')}>
          <div className={'panel confirm leave-confirm' + (switching ? ' switch-confirm' : '')}>
            <h2 id="dialog-title">Save changes to {section}?</h2>
            <p>
              You changed your {section === 'pricing' ? 'prices' : 'weekly hours'}.{' '}
              {switching
                ? 'Save them before you switch to ' + nextTab + ', or they’ll be lost.'
                : 'If you leave now, these changes won’t be saved.'}
            </p>
            <footer>
              <button className="outline" disabled={saving} onClick={() => go(leaving, true)}>
                Discard
              </button>
              <button className="dark" disabled={saving} onClick={() => form.current?.requestSubmit()}>
                {saving ? 'Saving…' : switching ? 'Save ' + section : 'Save and leave'}
              </button>
            </footer>
            <button className="keep" disabled={saving} onClick={() => setLeaving('')}>
              {switching ? 'Stay on ' + currentTab : 'Keep editing'}
            </button>
          </div>
        </Overlay>
      )}
      {joined && <CallDialog call={joined.call} close={() => setJoinedKey(undefined)} />}
      {reminder && <Reminder key={callKey(reminder.call)} item={reminder} dismiss={dismiss} join={join} />}
    </div>
  )
}

