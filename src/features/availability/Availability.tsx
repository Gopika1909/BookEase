import { useEffect, useState, type RefObject } from 'react'
import { ArrowLeft, CalendarDays, Check, Plus, Shield, X } from 'lucide-react'
import { callOptions, callPrices } from '../bookings/bookings'
import { blockLabel, days, defaults, time, type Call, type Range, type Schedule } from '../bookings/schedule'
import { Calendar } from './Calendar'
import { CopyHours } from './CopyHours'
import { ScheduleSelect } from './ScheduleSelect'
import { TimePicker } from './TimePicker'
import './availability.css'

const rules = [
  ['Break between calls', '0 min', '15 min', '30 min', '60 min'],
  ['Notice before a booking', '1 hour', '4 hours', '12 hours', '24 hours', '48 hours'],
  ['Book up to', '7 days ahead', '14 days ahead', '30 days ahead', '60 days ahead'],
]
const zones = [
  'Asia/Kolkata (IST)',
  'Asia/Dubai (GST)',
  'Europe/London (GMT)',
  'America/New_York (ET)',
  'America/Los_Angeles (PT)',
  'UTC',
]

type Props = {
  tab: string
  go: (page: string) => void
  invalid: () => void
  form: RefObject<HTMLFormElement | null>
  schedule: Schedule
  calls: Call[]
  back: () => void
  save: (data: Schedule) => void
  saving: boolean
  onDirty: (dirty: boolean) => void
}
export function Availability({
  form,
  schedule,
  calls,
  back,
  save,
  saving,
  onDirty,
  tab,
  go,
  invalid,
}: Props) {
  const pricing = tab === 'pricing'
  const [draft, setDraft] = useState(schedule)
  const [copy, setCopy] = useState(-1)
  const [edit, setEdit] = useState<{ day: number; index: number; range: Range }>()
  const [calendar, setCalendar] = useState(false)
  const dirty = !!edit || JSON.stringify(draft) !== JSON.stringify(schedule)
  const { hours, blocks } = draft
  const prices = callPrices(draft)
  useEffect(() => {
    onDirty(dirty)
    if (!dirty) return
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty, onDirty])
  function setDay(day: number, slots: Range[]) {
    setDraft({ ...draft, hours: hours.map((ranges, i) => (i === day ? slots : ranges)) })
    setEdit(undefined)
  }
  const conflict =
    edit &&
    (edit.range[0] >= edit.range[1] ||
      hours[edit.day].some(([a, b], j) => j !== edit.index && edit.range[0] < b && edit.range[1] > a))
  function edited() {
    if (!edit) return draft
    const { day, index, range } = edit
    const next = hours[day]
      .filter((_, i) => i !== index)
      .concat([range])
      .sort((a, b) => a[0] - b[0])
    return { ...draft, hours: hours.map((ranges, i) => (i === day ? next : ranges)) }
  }
  return (
    <>
      <button className="back-link" onClick={back}>
        <ArrowLeft size={15} /> Bookings
      </button>
      <form
        ref={form}
        onInvalid={invalid}
        onSubmit={(e) => {
          e.preventDefault()
          if (conflict) return invalid()
          if (saving) return
          const next = edited()
          setDraft(next)
          setEdit(undefined)
          save(next)
        }}
      >
        <fieldset disabled={saving}>
          <header className="page-top">
            <div>
              <h1>Availability{tab !== 'availability' && ' & pricing'}</h1>
              <p>Set when people can book you, and what your calls cost.</p>
            </div>
            <div className="settings">
              <ScheduleSelect
                label="Time zone"
                options={zones}
                value={draft.timezone}
                onChange={(timezone) => setDraft({ ...draft, timezone })}
                zone
              />
              <button
                className={'dark' + (saving ? ' saving' : '')}
                disabled={!dirty || !!conflict || saving}
              >
                {saving ? 'Saving…' : pricing ? 'Save pricing' : 'Save availability'}
              </button>
            </div>
          </header>
          <div className="tab-bar">
            <button type="button" aria-pressed={!pricing} onClick={() => pricing && go('settings')}>
              <CalendarDays size={14} /> Availability
            </button>
            <button type="button" aria-pressed={pricing} onClick={() => !pricing && go('pricing')}>
              ₹　Pricing
            </button>
          </div>
          {pricing ? (
            <section className="panel weekly prices">
              <h2>Call pricing</h2>
              <p>Set what each call costs.</p>
              {callOptions.map(({ type, duration }, i) => (
                <label key={type}>
                  {type} call · {duration} min (₹)
                  <input
                    type="number"
                    min="0"
                    max="999999"
                    required
                    value={prices[i]}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        prices: prices.map((price, j) => (i === j ? Number(e.target.value) : price)),
                      })
                    }
                  />
                </label>
              ))}
            </section>
          ) : (
            <div className="availability-grid">
              <section className="panel weekly">
                <h2>Weekly hours</h2>
                <p>
                  Set when you’re free. Fans and brands book from these hours — you approve every request.
                  Brand calls follow your AI agent’s hours while it’s on.
                </p>
                {days.map((day, i) => {
                  const slots = hours[i]
                  const isEditing = edit?.day === i
                  return (
                    <div className="day" key={day}>
                      <label>
                        <input
                          type="checkbox"
                          checked={!!slots.length}
                          onChange={() => setDay(i, slots.length ? [] : [[600, 1080]])}
                        />
                        {day}
                      </label>
                      <div className="slots">
                        {!slots.length && 'Unavailable'}
                        {slots.map((range, j) =>
                          isEditing && edit.index === j ? null : (
                            <button
                              type="button"
                              className="slot"
                              key={j}
                              disabled={!!edit}
                              aria-label={day + ' ' + time(range[0]) + ' – ' + time(range[1])}
                              onClick={() => setEdit({ day: i, index: j, range })}
                            >
                              {time(range[0])} – {time(range[1])}
                            </button>
                          ),
                        )}
                        {!!slots.length && !isEditing && (
                          <button
                            type="button"
                            className="add"
                            disabled={!!edit}
                            aria-label={'Add hours for ' + day}
                            onClick={() => {
                              const start = Math.min(slots[slots.length - 1][1] + 60, 1380)
                              setEdit({
                                day: i,
                                index: slots.length,
                                range: [start, Math.min(start + 120, 1440)],
                              })
                            }}
                          >
                            <Plus size={15} />
                          </button>
                        )}
                        {isEditing && (
                          <div className="inline-edit">
                            {[0, 1].map((n) => (
                              <TimePicker
                                key={n}
                                end={!!n}
                                slots={slots.filter((_, j) => j !== edit.index)}
                                value={edit.range[n]}
                                change={(value) => {
                                  const range: Range = [...edit.range]
                                  range[n] = value
                                  setEdit({ ...edit, range })
                                }}
                              />
                            ))}
                            <button
                              className="dark"
                              type="button"
                              disabled={!!conflict}
                              aria-label="Apply hours"
                              onClick={() => {
                                setDraft(edited())
                                setEdit(undefined)
                              }}
                            >
                              <Check size={14} />
                            </button>
                            <button
                              type="button"
                              aria-label="Cancel edit"
                              onClick={() => setEdit(undefined)}
                            >
                              <X size={14} />
                            </button>
                            {edit.index < slots.length && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDay(
                                    i,
                                    slots.filter((_, j) => j !== edit.index),
                                  )
                                }
                              >
                                Remove
                              </button>
                            )}
                            {conflict && (
                              <small role="alert">
                                Choose an end after the start and avoid overlapping hours.
                              </small>
                            )}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        className="copy"
                        aria-label={'Copy ' + day + ' hours'}
                        disabled={!!edit}
                        onClick={() => setCopy(i)}
                      >
                        Copy
                      </button>
                      {copy === i && (
                        <CopyHours
                          day={i}
                          hours={hours}
                          close={() => setCopy(-1)}
                          apply={(to) => {
                            setDraft({ ...draft, hours: hours.map((a, k) => (to.includes(k) ? slots : a)) })
                            setCopy(-1)
                          }}
                        />
                      )}
                    </div>
                  )
                })}
                <div className="info">
                  <Shield size={14} />
                  Changes to your hours only apply to new bookings — calls already booked won’t change.
                  Every request needs your approval, and unanswered requests expire after 48h or 2h before
                  the call.
                </div>
              </section>
              <aside>
                <section className="panel">
                  <h3>Unavailable days</h3>
                  <p>
                    No one can book you on these days. If your AI agent is on, it still takes brand calls.
                  </p>
                  {blocks.map((block, i) => (
                    <div className="block" key={i}>
                      <b>
                        {blockLabel(block).split(' ')[0]}
                        <strong>{blockLabel(block).slice(4)}</strong>
                      </b>
                      <span>
                        {block.note || 'Unavailable'}
                        <small>Unavailable all day</small>
                      </span>
                      <button
                        type="button"
                        aria-label={'Remove ' + blockLabel(block)}
                        onClick={() => setDraft({ ...draft, blocks: blocks.filter((_, j) => i !== j) })}
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ))}
                  <button type="button" className="outline" onClick={() => setCalendar(true)}>
                    Add unavailable days
                  </button>
                </section>
                <section className="panel rules">
                  <h3>Booking rules</h3>
                  <p>Recommended settings — most creators keep these.</p>
                  {rules.map(([label, ...options], i) => (
                    <div className="rule" key={label}>
                      <label htmlFor={`rule-${i}`}>{label}</label>
                      <ScheduleSelect
                        id={`rule-${i}`}
                        label={label}
                        options={options}
                        value={draft.rules[i]}
                        onChange={(value) =>
                          setDraft({
                            ...draft,
                            rules: draft.rules.map((r, j) => (j === i ? value : r)),
                          })
                        }
                      />
                    </div>
                  ))}
                  <button type="button" onClick={() => setDraft({ ...draft, rules: defaults })}>
                    Reset to recommended
                  </button>
                </section>
                <section className="panel">
                  <h3>Barter collaborations</h3>
                  <p>
                    Whether brands can offer you a product-exchange deal instead of a paid one — based on
                    your Instagram follower count.
                  </p>
                  <strong>●　Available to you — under 10,000 Instagram followers</strong>
                  <p>
                    AI never takes a barter call, even if your AI agent is on. You’ll handle those yourself.
                  </p>
                </section>
              </aside>
            </div>
          )}
        </fieldset>
      </form>
      {calendar && (
        <Calendar
          blocks={blocks}
          calls={calls}
          close={() => setCalendar(false)}
          add={(block) => {
            setDraft({ ...draft, blocks: [...blocks, block] })
            setCalendar(false)
          }}
        />
      )}
    </>
  )
}

