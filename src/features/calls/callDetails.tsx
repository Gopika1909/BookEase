import { Phone, Video } from 'lucide-react'
import { displayDate, type Call } from '../bookings/schedule'

const portraits = new Map([
  ['Priya Sharma', '0 0'],
  ['Rohan Mehta', '50% 0'],
  ['Kabir Singh', '100% 0'],
  ['Ananya Rao', '0 100%'],
  ['Meera Iyer', '50% 100%'],
])

export function CallerAvatar({ call }: { call: Call }) {
  const position = !call.booking && portraits.get(call.name)
  return position ? (
    <i aria-hidden="true" className="fan-initial portrait" style={{ backgroundPosition: position }} />
  ) : (
    <i aria-hidden="true" className="fan-initial">
      {call.name[0]}
    </i>
  )
}

export function initial(name: string) {
  return <i className="fan-initial">{name[0]}</i>
}

export function kind(call: Call, size = 13) {
  return call.type === 'Video' ? <Video size={size} /> : <Phone size={size} />
}

export function when(call: Call) {
  return displayDate(call.day) + ' · ' + call.at
}

