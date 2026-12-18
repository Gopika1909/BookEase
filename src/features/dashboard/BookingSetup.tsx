import { ArrowUpRight, CalendarDays, Handshake } from 'lucide-react'

export function BookingSetup({ start }: { start: () => void }) {
  return (
    <>
      <h1>Bookings</h1>
      <p>Get booked for 1:1 calls by fans and brands.</p>
      <section className="intro">
        <div className="kicker">Bookings · 1:1 calls</div>
        <h2>
          Get paid for your time,
          <br />
          and let brands come to you
        </h2>
        <p>
          Fans book paid video or voice calls with you. Brands book calls to talk collabs. You set the hours
          and prices — and approve every request.
        </p>
        <button onClick={start}>
          Set up bookings <ArrowUpRight size={17} />
        </button>
        <small>Takes about 3 minutes. Nothing goes live until you share your link.</small>
        <div className="orbit" aria-hidden="true">
          <div className="example">
            <div>
              <i>P</i>
              <span>
                Priya Sharma<small>Video · 30 min · Thu 4:00 PM</small>
              </span>
              <strong>₹1,500</strong>
            </div>
            <div>
              <span>Decline</span>
              <span>Accept</span>
            </div>
          </div>
          <b>
            <Handshake size={14} /> Nike wants a collab call
          </b>
        </div>
      </section>
      <section className="panel steps">
        <header>
          <span className="kicker" style={{ textTransform: 'none' }}>
            GET STARTED · 2 STEPS + 2 s OPTIONAL
          </span>
          <small>0 of 2 done</small>
        </header>
        <div>
          <strong>1</strong>
          <h3>Set your hours &amp; prices</h3>
          <p>Pick when people can book you and what each call costs — all on one page.</p>
          <button className="dark" onClick={start}>
            <CalendarDays size={13} />
            Set hours &amp; prices
          </button>
        </div>
        <div>
          <strong>2</strong>
          <h3>
            Let AI take brand calls <span>Optional</span>
          </h3>
          <p>Your AI agent talks in your voice, finds out budget and timeline, and sends you a summary.</p>
        </div>
      </section>
    </>
  )
}

