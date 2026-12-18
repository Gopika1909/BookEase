import { useId, useLayoutEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Globe } from 'lucide-react'
import { useDismiss } from './useDismiss'

export function ScheduleSelect({
  id,
  label,
  options,
  value,
  onChange,
  zone = false,
}: {
  id?: string
  label: string
  options: string[]
  value: string
  onChange: (value: string) => void
  zone?: boolean
}) {
  const listId = useId()
  const [active, setActive] = useState<number | null>(null)
  const open = active !== null
  const ref = useDismiss(() => setActive(null), open)
  const list = useRef<HTMLDivElement>(null)
  const selected = options.indexOf(value)

  useLayoutEffect(() => {
    if (!open) return
    function position() {
      const menu = list.current!
      const rect = ref.current!.getBoundingClientRect()
      const below = window.innerHeight - rect.bottom
      const above = rect.top
      const flip = below < menu.scrollHeight + 20 && above > below
      menu.classList.toggle('above', flip)
      menu.style.maxHeight = Math.max(0, (flip ? above : below) - 18) + 'px'
    }
    position()
    window.addEventListener('resize', position)
    return () => window.removeEventListener('resize', position)
  }, [open, ref])

  useLayoutEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [active, open])

  function choose(index: number) {
    onChange(options[index])
    setActive(null)
  }

  return (
    <div className="schedule-select" ref={ref}>
      <button
        id={id}
        type="button"
        role="combobox"
        className={zone ? 'select-zone' : 'select-rule'}
        aria-label={label}
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        onBlur={() => setActive(null)}
        onClick={(e) => {
          e.currentTarget.focus({ preventScroll: true })
          setActive(open ? null : selected)
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') setActive(Math.min((active ?? selected) + 1, options.length - 1))
          else if (e.key === 'ArrowUp') setActive(Math.max((active ?? selected) - 1, 0))
          else if (e.key === 'Home') setActive(0)
          else if (e.key === 'End') setActive(options.length - 1)
          else if (open && (e.key === 'Enter' || e.key === ' ')) choose(active)
          else return
          e.preventDefault()
        }}
      >
        {zone && <Globe size={14} />}
        {value}
        <ChevronDown size={14} />
      </button>
      {open && (
        <div
          className="panel popover schedule-options"
          id={listId}
          ref={list}
          role="listbox"
          aria-label={label}
          onMouseDown={(e) => e.preventDefault()}
        >
          {options.map((option, index) => (
            <div
              key={option}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={option === value}
              className={index === active ? 'highlighted' : undefined}
              onClick={() => choose(index)}
            >
              {option}
              {option === value && <Check size={15} />}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

