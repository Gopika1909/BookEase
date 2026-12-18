import { callKey, initial, type BookingData, type Call, type Request, type Schedule } from './schedule'

export const callOptions = [
  { type: 'Video', duration: 30, price: 1500 },
  { type: 'Voice', duration: 15, price: 800 },
]
const minute = 60000
export const hour = 60 * minute
const dayLength = 24 * hour

type Slot = { day: string; minutes: number; startsAt: number }

export function callPrices(schedule: Schedule) {
  return callOptions.map((call, i) => schedule.prices?.[i] ?? call.price)
}

// UTC offsets can change during the booking window.
export function availableDays(data: BookingData, duration: number, now = Date.now()) {
  const schedule = data.schedule ?? initial
  const [gap, notice, horizon] = schedule.rules.map((value) => parseInt(value, 10))
  const clock = new Intl.DateTimeFormat('sv-SE', {
    timeZone: schedule.timezone.split(' ')[0],
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  })
  const localTime = (instant: number) => Date.parse(clock.format(instant).replace(' ', 'T') + 'Z')
  const today = Math.floor(localTime(now) / dayLength) * dayLength
  const busy = [...data.calls, ...data.pending].filter((call) => call.booking)
  const result: { day: string; slots: Slot[] }[] = []
  for (let offset = 0; offset <= horizon; offset++) {
    const midnight = today + offset * dayLength
    const date = new Date(midnight)
    const day = date.toISOString().slice(0, 10)
    if (schedule.blocks.some((b) => day >= b.start && day <= b.end)) continue
    const slots: Slot[] = []
    const noon = midnight + 12 * hour
    const zoneOffset = localTime(noon) - noon
    for (const [from, to] of schedule.hours[(date.getUTCDay() + 6) % 7]) {
      for (let minutes = from; minutes + duration <= to; minutes += 30) {
        const wallTime = midnight + minutes * minute
        const guess = wallTime - zoneOffset
        const startsAt = guess + wallTime - localTime(guess)
        if (startsAt < now + notice * hour || startsAt <= now + 2 * hour || localTime(startsAt) !== wallTime)
          continue
        const taken = busy.some((call) => {
          const other = call.booking!.startsAt
          return (
            startsAt < other + (call.duration + gap) * minute && startsAt + (duration + gap) * minute > other
          )
        })
        if (!taken) slots.push({ day, minutes, startsAt })
      }
    }
    if (slots.length) result.push({ day, slots })
  }
  return result
}

export function overlappingRequests(request: Request, pending: Request[]) {
  const start = request.booking?.startsAt
  if (start == null) return []
  return pending.filter(
    (other) =>
      other.booking &&
      callKey(other) !== callKey(request) &&
      other.booking.startsAt < start + request.duration * minute &&
      start < other.booking.startsAt + other.duration * minute,
  )
}

export function guestHistory(request: Request, data: BookingData) {
  const { booking } = request
  if (!booking) return request.history
  // Guests have no account ID.
  const normalize = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase()
  const guest = normalize(request.name)
  const count = data.calls.filter(
    (call) => call.booking && call.booking.createdAt < booking.createdAt && normalize(call.name) === guest,
  ).length
  return count
    ? count + ' prior booking' + (count === 1 ? '' : 's') + ' under this name'
    : 'First booking under this name'
}

type PastBooking = {
  call: Call
  status: 'Completed' | 'Declined' | 'Cancelled' | 'Expired'
  note?: string
  reason?: string
  share?: boolean
  refundedAmount?: string
}

function closedRequests(data: BookingData): PastBooking[] {
  return [
    ...data.declined.map(({ request, ...decision }) => ({
      call: request,
      status: 'Declined' as const,
      ...decision,
      // Older records omit the refund amount.
      refundedAmount: decision.refundedAmount ?? (request.booking ? undefined : request.price),
    })),
    ...(data.cancelled ?? []).map((call) => ({ call, status: 'Cancelled' as const })),
    ...(data.expired ?? []).map((call) => ({ call, status: 'Expired' as const })),
  ]
}

export function pastBookings(data: BookingData, completed: Call[]) {
  const entries: PastBooking[] = [
    ...[...completed, ...(data.previousCalls ?? [])].map((call) => ({ call, status: 'Completed' as const })),
    ...closedRequests(data),
  ]
  const scheduled = (call: Call) => call.booking?.startsAt ?? Date.parse(call.day)
  return entries.sort((a, b) => scheduled(b.call) - scheduled(a.call))
}

export function bookingHistory(data: BookingData, now = Date.now()) {
  const entries = [
    ...data.pending.map((call) => ({ call, status: 'Pending' as const, note: '' })),
    ...data.calls.map((call) => {
      const ended = call.booking && call.booking.startsAt + call.duration * minute <= now
      return { call, status: ended ? ('Completed' as const) : ('Confirmed' as const), note: '' }
    }),
    ...closedRequests(data),
  ]
  // Exclude demo calls from guest history.
  return entries
    .flatMap(({ call, status, note }) =>
      call.booking ? [{ call, status, note, booking: call.booking }] : [],
    )
    .sort((a, b) => b.booking.createdAt - a.booking.createdAt)
}

export function responseTime(call: Call) {
  if (!call.booking) return ''
  const minutes = Math.ceil((call.booking.expiresAt - Date.now()) / minute)
  return minutes >= 60 ? Math.ceil(minutes / 60) + 'h' : Math.max(1, minutes) + 'm'
}

