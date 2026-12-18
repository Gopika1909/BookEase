import { useEffect, useRef, useState } from 'react'
import { Back, ErrorText } from '../../components/ui'
import { requestSms } from './api'

export function Verification({
  number,
  back,
  verify,
}: {
  number: string
  back: () => void
  verify: (identity: string) => void
}) {
  const [digits, setDigits] = useState<string[]>(Array(6).fill(''))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<'resend' | 'check' | null>(null)
  const [seconds, setSeconds] = useState(30)
  const fields = useRef<(HTMLInputElement | null)[]>([])
  const form = useRef<HTMLFormElement>(null)
  async function submit(action: 'resend' | 'check') {
    if (busy || (action === 'check' && digits.includes(''))) return
    setBusy(action)
    setError('')
    try {
      const identity = await requestSms(number, action === 'check' ? digits.join('') : undefined)
      if (!form.current) return
      if (action === 'check') verify(identity)
      else {
        setDigits(Array(6).fill(''))
        setSeconds(30)
        fields.current[0]?.focus()
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not verify your number.')
    } finally {
      setBusy(null)
    }
  }
  useEffect(() => {
    if (!seconds) return
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000)
    return () => clearTimeout(timer)
  }, [seconds])
  function insert(index: number, text: string) {
    if (busy) return
    const chars = text.replace(/\D/g, '').slice(0, 6)
    if (chars.length === 6) index = 0
    const next = [...digits]
    if (!chars) next[index] = ''
    else next.splice(index, chars.length, ...chars)
    setDigits(next.slice(0, 6))
    setError('')
    fields.current[Math.min(index + chars.length, 5)]?.focus()
  }
  return (
    <form
      ref={form}
      className="card otp"
      onSubmit={(e) => {
        e.preventDefault()
        void submit('check')
      }}
    >
      <Back onClick={back} />
      <h2 id="dialog-title">Enter verification code</h2>
      <p>
        We sent a 6-digit code to +91 {number.slice(0, 5)} {number.slice(5)}.
      </p>
      <div className="digits">
        {digits.map((digit, i) => (
          <input
            key={i}
            ref={(el) => {
              fields.current[i] = el
            }}
            inputMode="numeric"
            aria-label={'Digit ' + (i + 1)}
            autoComplete={i === 0 ? 'one-time-code' : 'off'}
            value={digit}
            readOnly={!!busy}
            aria-invalid={!!error}
            onFocus={(e) => e.target.select()}
            onClick={(e) => e.currentTarget.select()}
            onPaste={(e) => {
              e.preventDefault()
              insert(i, e.clipboardData.getData('text'))
            }}
            onChange={(e) => insert(i, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Backspace' && !digit && i) {
                e.preventDefault()
                insert(i - 1, '')
              }
              if (e.key === 'ArrowLeft') fields.current[i - 1]?.focus()
              if (e.key === 'ArrowRight') fields.current[i + 1]?.focus()
            }}
          />
        ))}
      </div>
      {error && <ErrorText>{error}</ErrorText>}
      <div className="note">
        Didn’t get a code?{' '}
        <button type="button" disabled={!!seconds || !!busy} onClick={() => void submit('resend')}>
          {busy === 'resend' ? 'Sending…' : 'Resend'}
          {seconds > 0 && ' in 0:' + String(seconds).padStart(2, '0')}
        </button>
      </div>
      <button className="primary" disabled={!!busy || digits.includes('')}>
        {busy === 'check' ? 'Verifying…' : 'Verify'}
      </button>
    </form>
  )
}

