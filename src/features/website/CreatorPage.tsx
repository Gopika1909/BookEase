import { useState } from 'react'
import { BadgeCheck, Check, ChevronDown, Image as ImageIcon, Pin, Send } from 'lucide-react'
import type { Profile } from '../account/accounts'
import yoga from '../../assets/yoga.png'
import maya from '../../assets/maya.jpg'
import './creator.css'

const highlights = ['Yoga', 'Recipes', 'Studio', 'Q&A', 'Travel', 'Tips']
const plans = [
  { name: 'Community', price: 199, description: 'Community posts & Lives' },
  { name: 'Inner Circle', price: 599, description: 'Everything + 1:1 access' },
]
const events = [
  'Live Q&A: Building a Slow Morning Routine',
  'Live Yoga: Stretch & Reset',
  'Studio Q&A: Teaching Yoga',
]
function signIn() {
  location.hash = 'auth'
}

function CreatorBio({ profile, preview }: { profile?: Profile; preview: boolean }) {
  const [more, setMore] = useState(false)
  const [connect, setConnect] = useState(false)
  const name = profile ? profile.first + ' ' + profile.last : 'Maya Chen'
  const portrait = <img className="creator-avatar" src={profile?.photo || maya} alt={name} />
  return (
    <div>
      <section className="creator-bio">
        <img className="creator-cover" src={yoga} alt="Yoga by the sea at sunset" />
        {preview ? (
          <button
            aria-label="Edit profile"
            className="avatar-edit"
            onClick={() => (location.hash = 'profile')}
          >
            {portrait}
          </button>
        ) : (
          portrait
        )}
        <h2>
          {name} <BadgeCheck size="0.68em" aria-label="Verified" />
        </h2>
        <p>
          Yoga teacher &amp; wellness coach · slow living advocate. Sharing what’s helping me build a life
          that feels good, one mindful step at a time
          {more && '. Join me for weekly practices, recipes and studio updates.'}{' '}
          <button aria-expanded={more} onClick={() => setMore(!more)}>
            {more ? 'see less' : 'see more'}
          </button>
        </p>
        <div className="creator-actions">
          <button className="creator-cta" onClick={signIn}>
            Send Enquiry
          </button>
          <button aria-expanded={connect} onClick={() => setConnect(!connect)}>
            Connect <ChevronDown size="1em" />
          </button>
          {connect && (
            <div className="creator-menu">
              <a href="#booking-page">Book a call</a>
              <button onClick={signIn}>Message {name.split(' ')[0]}</button>
            </div>
          )}
        </div>
      </section>
      <section className="creator-highlights">
        <h3>Highlights</h3>
        <div>
          {highlights.map((title) => (
            <span key={title}>{title}</span>
          ))}
        </div>
      </section>
    </div>
  )
}

function Gallery({ pinned = false }: { pinned?: boolean }) {
  return (
    <div className={'creator-gallery' + (pinned ? ' pinned-gallery' : '')} aria-label="Post photos">
      {Array.from({ length: pinned ? 5 : 3 }, (_, i) => (
        <div key={i}>
          {i === 4 ? '+3' : <ImageIcon size={i === 0 ? '1.25em' : '1.1em'} strokeWidth={1.7} />}
        </div>
      ))}
    </div>
  )
}

const filters = ['All', 'Members Only', 'Public'] as const
type Filter = (typeof filters)[number]
function Feed({ filter, select }: { filter: Filter; select: (filter: Filter) => void }) {
  const [more, setMore] = useState(false)
  return (
    <section className="creator-feed">
      <div className="creator-filters">
        {filters.map((item) => (
          <button key={item} aria-pressed={filter === item} onClick={() => select(item)}>
            {item}
          </button>
        ))}
      </div>
      <h3>Recent</h3>
      {filter !== 'Members Only' && (
        <article>
          <div className="post-time">
            <strong>
              <Pin size="1.15em" /> Pinned
            </strong>{' '}
            1h ago
          </div>
          <Gallery pinned />
          <p>Sunday market haul + what’s in my studio bag this week</p>
        </article>
      )}
      {filter !== 'Members Only' && (
        <article>
          <div className="post-time">2h ago</div>
          <p className="post-body">
            Three things I wish someone told me before my first year of teaching yoga: your body will not
            look like your students’ bodies, rest is a practice not a reward, and the
            {more ? ' best classes leave space for everyone to move at their own pace.' : '...'}
          </p>
          <button className="read-post" aria-expanded={more} onClick={() => setMore(!more)}>
            {more ? 'see less' : 'see more'}
          </button>
        </article>
      )}
      {filter !== 'Public' && (
        <article>
          <div className="post-time">5h ago</div>
          <Gallery />
          <p>Studio shoot</p>
        </article>
      )}
    </section>
  )
}

function Offers() {
  const [event, setEvent] = useState(0)
  const [expanded, setExpanded] = useState(false)
  return (
    <div>
      <section className="creator-event">
        <span>Upcoming event</span>
        <h3>{events[event]}</h3>
        <div>Sunday, {6 + event * 7} · 7:00 PM</div>
        <button onClick={signIn}>Set Reminder</button>
      </section>
      <div className="event-dots">
        {events.map((title, i) => (
          <button key={title} aria-label={title} aria-pressed={event === i} onClick={() => setEvent(i)} />
        ))}
      </div>
      <div className="subscription-title">
        <h3>Subscriptions</h3>
        <button onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
          {expanded ? 'Show less' : 'View all ›'}
        </button>
      </div>
      {plans.map((plan) => (
        <section key={plan.name} className="creator-plan">
          <h4>{plan.name}</h4>
          <div>
            <strong>₹{plan.price}</strong> /mo
          </div>
          <p>{plan.description}</p>
          {expanded && (
            <p>
              {plan.price === 199
                ? 'Join members-only conversations and live sessions.'
                : 'Includes Community and personal sessions with your coach.'}
            </p>
          )}
          <button className="creator-cta" onClick={signIn}>
            Subscribe
          </button>
        </section>
      ))}
    </div>
  )
}

export function CreatorPage({ profile, preview }: { profile?: Profile; preview: boolean }) {
  const [filter, select] = useState<Filter>('All')
  const [copied, setCopied] = useState(false)
  async function share() {
    const url = new URL('#creator', location.href).href
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt('Copy website link', url)
    }
  }
  return (
    <div className={'creator-shell' + (preview ? '' : ' standalone')}>
      <div className="creator-page">
        <header className="creator-header">
          <nav>
            <button aria-pressed={filter !== 'Members Only'} onClick={() => select('All')}>
              Home
            </button>
            <button aria-pressed={filter === 'Members Only'} onClick={() => select('Members Only')}>
              Exclusive
            </button>
          </nav>
          <button onClick={signIn}>Log In</button>
          <button className="creator-cta" onClick={signIn}>
            Join
          </button>
          <button
            className="creator-share"
            aria-label={copied ? 'Link copied' : 'Copy website link'}
            onClick={share}
          >
            {copied ? <Check size="1em" /> : <Send size="1em" />}
          </button>
        </header>
        <div className="creator-grid">
          <CreatorBio profile={profile} preview={preview} />
          <Feed filter={filter} select={select} />
          <Offers />
        </div>
      </div>
    </div>
  )
}

