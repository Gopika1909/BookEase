import { useEffect, useLayoutEffect, useReducer, useState } from 'react'
import { callKey, displayDate, time, upcoming, type BookingData, type Call } from '../bookings/schedule'

const minute = 60_000
const reminderWindow = 30 * minute
const joinWindow = 10 * minute
const snoozeTime = 5 * minute

function countdown(ms: number) {
  if (!Number.isFinite(ms) || ms <= 0) return ''
  const minutes = Math.ceil(ms / minute)
  if (minutes < 60) return minutes + ' min'
  if (minutes >= 1440) return Math.floor(minutes / 1440) + 'd'
  return Math.floor(minutes / 60) + 'h' + (minutes % 60 ? ' ' + (minutes % 60) + 'm' : '')
}

function session(call: Call, now: number, startsAt: number) {
  const remaining = startsAt - now
  const elapsedMinutes = Math.floor((now - startsAt) / minute)
  const endsAt = startsAt + call.duration * minute
  const timeZone = call.booking?.timezone.split(' ')[0] ?? 'Asia/Kolkata'
  const clock = new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', minute: '2-digit' })
  const today = call.booking
    ? new Date(now).toLocaleDateString('sv-SE', { timeZone }) === call.day
    : Number.isFinite(startsAt)
  return {
    call,
    startsAt,
    endsAt,
    live: remaining <= 0 && now < endsAt,
    started: elapsedMinutes > 0 ? 'Started ' + elapsedMinutes + ' min ago' : '',
    ready: remaining <= joinWindow && now < endsAt,
    countdown: countdown(remaining),
    date: today ? 'Today' : displayDate(call.day),
    start: call.booking ? clock.format(startsAt) : call.at.split(' – ')[0] + ' ' + call.at.slice(-2),
    zone: call.booking ? (call.booking.timezone.match(/\((.+)\)$/)?.[1] ?? timeZone) : 'IST',
    opens: call.booking ? clock.format(startsAt - joinWindow) : time(16 * 60 - joinWindow / minute),
    remindAtStart: remaining <= snoozeTime,
  }
}

export type CallSession = ReturnType<typeof session>

// Keep the demo start time across reloads.
function useCallPreview(data: BookingData, page: string | undefined, creator: string) {
  const key = 'bookease:call-preview:' + creator
  const [preview, setPreview] = useState<{ startsAt: number; entry: string } | null>(() =>
    JSON.parse(sessionStorage.getItem(key) ?? 'null'),
  )
  const enabled = !!page && data.calls.some((call) => !call.booking && call.name === upcoming[0].name)
  useLayoutEffect(() => {
    if (!enabled) return
    const now = Date.now()
    if (preview && (page !== 'live' || preview.startsAt <= now)) return
    let startsAt = now + reminderWindow
    if (page === 'bookings') startsAt = now + 8 * minute
    else if (page === 'calls') startsAt = now + 135 * minute
    else if (page === 'live') startsAt = now - 2 * minute
    const next = { startsAt, entry: page }
    sessionStorage.setItem(key, JSON.stringify(next))
    setPreview(next)
  }, [enabled, key, page, preview])
  return enabled ? preview : null
}

export function useCallSchedule(data: BookingData, previewPage: string | undefined, creator: string) {
  const [tick, refresh] = useReducer((n) => n + 1, 0)
  const now = Date.now()
  const completed: Call[] = []
  const sessions: CallSession[] = []
  let wakeAt = Infinity
  const preview = useCallPreview(data, previewPage, creator)
  const previewStart = preview?.startsAt
  const showCardFirst = preview?.entry === 'bookings' && previewPage === 'bookings'
  const previewJoinKey = `bookease:preview-joined:${creator}:${previewStart}`
  const previewJoinedAt = previewStart && Number(sessionStorage.getItem(previewJoinKey))

  function joinPreview(now: number) {
    sessionStorage.setItem(previewJoinKey, String(now))
    refresh()
  }

  for (const call of data.calls) {
    const startsAt = call.booking?.startsAt ?? (call.name === upcoming[0].name ? previewStart : undefined)
    const attended = !call.booking && startsAt != null && previewJoinedAt
    const item = session(attended ? { ...call, creatorJoinedAt: attended } : call, now, startsAt ?? Infinity)
    if (item.endsAt <= now) {
      completed.push(item.call)
      continue
    }
    sessions.push(item)
    if (startsAt != null) {
      const boundary = item.live ? item.endsAt : startsAt
      wakeAt = Math.min(wakeAt, now + ((boundary - now) % minute || minute))
    }
  }
  sessions.sort((a, b) => a.startsAt - b.startsAt)
  for (const { booking } of data.pending) {
    if (booking && booking.expiresAt > now)
      wakeAt = Math.min(wakeAt, now + ((booking.expiresAt - now) % minute || minute))
  }

  function storageKey(item: CallSession) {
    const key = `bookease:reminder:${creator}:${callKey(item.call)}:${item.startsAt}`
    return item.live ? key + ':live' : key
  }
  // Show the newest live call first, then the next booking.
  let reminder: CallSession | undefined
  for (const item of sessions) {
    if (item.startsAt - now > reminderWindow || (reminder && !item.live)) break
    if (item.call.creatorJoinedAt != null) continue
    const until = Number(sessionStorage.getItem(storageKey(item)))
    // Skip the first alert when the demo card is visible.
    if (showCardFirst && !item.call.booking && !item.live && !until) continue
    if (until > now) wakeAt = Math.min(wakeAt, until)
    else reminder = item
  }

  function dismiss(item: CallSession, snooze = false) {
    const until = snooze ? Math.min(Date.now() + snoozeTime, item.startsAt) : item.endsAt
    sessionStorage.setItem(storageKey(item), String(until))
    refresh()
  }

  useEffect(() => {
    const timer = Number.isFinite(wakeAt)
      ? window.setTimeout(refresh, Math.max(0, wakeAt - Date.now()))
      : undefined
    window.addEventListener('focus', refresh)
    window.addEventListener('pageshow', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('pageshow', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [wakeAt, tick])

  return { sessions, completed, reminder, dismiss, joinPreview }
}

