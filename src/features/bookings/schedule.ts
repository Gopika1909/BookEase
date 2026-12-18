export type Range = [number, number]
export type Block = { start: string; end: string; note: string }
export type Schedule = {
  hours: Range[][]
  blocks: Block[]
  timezone: string
  rules: string[]
  prices?: number[]
}
export const defaults = ['15 min', '24 hours', '30 days ahead']
export const initial: Schedule = {
  hours: [
    [
      [600, 780],
      [900, 1080],
    ],
    [
      [600, 780],
      [840, 1080],
    ],
    [[600, 1080]],
    [
      [660, 780],
      [840, 1080],
    ],
    [[600, 960]],
    [[660, 840]],
    [],
  ],
  blocks: [{ start: '2026-10-15', end: '2026-10-18', note: 'Travelling' }],
  timezone: 'Asia/Kolkata (IST)',
  rules: defaults,
}
export const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
export function time(minutes: number) {
  return (
    (Math.floor(minutes / 60) % 12 || 12) +
    ':' +
    String(minutes % 60).padStart(2, '0') +
    (minutes >= 720 && minutes < 1440 ? ' PM' : ' AM')
  )
}
export const displayDate = (day: string, weekday = true) =>
  new Date(day + 'T12:00:00').toLocaleDateString('en-US', {
    weekday: weekday ? 'short' : undefined,
    month: 'short',
    day: 'numeric',
  })
export function blockLabel(block: Block) {
  const start = displayDate(block.start, false)
  const end =
    block.start.slice(0, 7) === block.end.slice(0, 7) ? +block.end.slice(8) : displayDate(block.end, false)
  return block.start === block.end ? start : start + '–' + end
}
export const upcoming = [
  {
    name: 'Kabir Singh',
    day: '2026-10-05',
    at: '4:00 – 4:30 PM',
    type: 'Video',
    duration: 30,
    price: '₹1,500',
  },
  {
    name: 'Ananya Rao',
    day: '2026-10-07',
    at: '6:00 – 6:15 PM',
    type: 'Voice',
    duration: 15,
    price: '₹800',
  },
  {
    name: 'Meera Iyer',
    day: '2026-10-10',
    at: '12:00 – 12:30 PM',
    type: 'Video',
    duration: 30,
    price: '₹1,500',
  },
]
export const previousCalls = [
  { ...upcoming[1], name: 'Rohan Mehta', day: '2026-09-25' },
  { ...upcoming[1], name: 'Rohan Mehta', day: '2026-09-18' },
]
export const requests = [
  {
    name: 'Priya Sharma',
    day: '2026-10-08',
    at: '4:00 – 4:30 PM',
    type: 'Video',
    duration: 30,
    price: '₹1,500',
    handle: '@priya.wellness',
    history: 'First-time booking',
    competing: 1,
    deadline: '22h',
    message:
      'Excited to chat about my wellness routine — first time booking! I’d love tips on building a morning habit.',
  },
  {
    name: 'Rohan Mehta',
    day: '2026-10-09',
    at: '11:00 – 11:15 AM',
    type: 'Voice',
    duration: 15,
    price: '₹800',
    handle: '@rohan.fits',
    history: 'Booked 2 calls before',
    deadline: '40h',
    message: 'Quick fitness Q&A, following up on your last reel.',
  },
]
type Booking = {
  id: string
  createdAt: number
  startsAt: number
  expiresAt: number
  timezone: string
}
export type Call = (typeof upcoming)[number] & { booking?: Booking; creatorJoinedAt?: number }
export type Request = (typeof requests)[number] & Call
export type Declined = {
  request: Request
  reason: string
  note: string
  share: boolean
  refundedAmount?: string
}
export type BookingData = {
  schedule?: Schedule
  calls: Call[]
  previousCalls?: Call[]
  pending: Request[]
  declined: Declined[]
  cancelled?: Call[]
  expired?: Request[]
}

export const callKey = (call: Call) => call.booking?.id ?? call.name

