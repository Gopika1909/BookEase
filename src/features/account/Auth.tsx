import { useEffect, useState } from 'react'
import { Mail, Smartphone } from 'lucide-react'
import { FcGoogle } from 'react-icons/fc'
import { FaApple } from 'react-icons/fa'
import { Back, ErrorText } from '../../components/ui'
import { accountFor } from './accounts'
import { emailApi, requestSms } from './api'
import { Password } from './Password'
import { Verification } from './Verification'

type Step = 'email' | 'phone' | 'login' | 'register' | 'otp' | 'reset' | 'inbox'

export function Auth({
  onSignIn,
  onSoftChange,
}: {
  onSignIn: (identity: string) => void
  onSoftChange: (soft: boolean) => void
}) {
  const [step, setStep] = useState<Step>('email')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [sending, setSending] = useState(false)
  const [retryAt, setRetryAt] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [resent, setResent] = useState(false)
  const [localLink, setLocalLink] = useState(false)
  useEffect(() => {
    if (!retryAt) return
    function tick() {
      const remaining = Math.ceil((retryAt - Date.now()) / 1000)
      setSecondsLeft(Math.max(0, remaining))
      if (remaining <= 0) setRetryAt(0)
    }
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [retryAt])
  const [error, setError] = useState('')
  const id = email.trim().toLowerCase()
  const mobile = step === 'phone'
  const changeStep = (next: Step) => {
    setError('')
    setStep(next)
    onSoftChange(next === 'email' || next === 'phone')
  }
  async function sendReset() {
    if (sending || retryAt) return
    setSending(true)
    setError('')
    setResent(false)
    try {
      const data = await emailApi('forgot', { email: id, legacy: !!accountFor(id)?.password })
      if (!data.sent) throw new Error('Could not send your reset email.')
      setLocalLink(data.local === true)
      setRetryAt(Date.now() + 30000)
      setResent(step === 'inbox')
      changeStep('inbox')
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not send your reset email.')
    } finally {
      setSending(false)
    }
  }
  const number = phone
    .replace(/^\+91\s*/, '')
    .replace(/\D/g, '')
    .replace(/^91(?=\d{10}$)/, '')
  if (step === 'otp')
    return <Verification number={number} back={() => changeStep('phone')} verify={onSignIn} />
  if (step !== 'phone' && step !== 'email') {
    const back = { login: 'email', register: 'email', reset: 'login', inbox: 'reset' } as const
    return (
      <div className="card">
        <Back onClick={() => !sending && changeStep(back[step])} />
        <div className="identity">
          <span>{id}</span>
          <button
            disabled={sending}
            onClick={() => {
              setRetryAt(0)
              changeStep('email')
            }}
          >
            Edit
          </button>
        </div>
        {step === 'reset' || step === 'inbox' ? (
          <>
            <h2 id="dialog-title">{step === 'reset' ? 'Reset your password' : 'Check your inbox'}</h2>
            <p>
              {step === 'reset'
                ? "We'll send a reset link to the email above."
                : (resent ? "We've sent a new reset link to " : "We've sent a password reset link to ") +
                  id +
                  '. Use it within 15 minutes.'}
            </p>
            {step === 'inbox' && localLink && (
              <p>Open the link on this computer while BookEase is running.</p>
            )}
            {error && <ErrorText>{error}</ErrorText>}
            {step === 'reset' ? (
              <button className="primary" disabled={sending || !!retryAt} onClick={sendReset}>
                {sending ? 'Sending…' : retryAt ? 'Please wait before resending' : 'Send Reset Link'}
              </button>
            ) : (
              <>
                <button className="primary" disabled={sending} onClick={() => changeStep('login')}>
                  Back to Log In
                </button>
                <div className="note">
                  Didn’t get it?{' '}
                  <button disabled={sending || !!retryAt} onClick={sendReset}>
                    {sending ? 'Sending…' : retryAt ? 'Resend in ' + secondsLeft + 's' : 'Resend link'}
                  </button>
                </div>
              </>
            )}
          </>
        ) : (
          <Password
            id={id}
            create={step === 'register'}
            forgot={() => changeStep('reset')}
            done={() => onSignIn(id)}
          />
        )}
      </div>
    )
  }
  async function submit() {
    if (mobile) {
      if (sending) return
      if (!/^[6-9]\d{9}$/.test(number)) return setError('Please enter a valid Indian mobile number.')
      setError('')
      setSending(true)
      try {
        await requestSms(number)
        changeStep('otp')
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not send the SMS.')
      } finally {
        setSending(false)
      }
    } else {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(id)) return setError('Please enter a valid email address.')
      if (sending) return
      setSending(true)
      setError('')
      try {
        const data = await emailApi('lookup', { email: id })
        changeStep(data.exists || accountFor(id) ? 'login' : 'register')
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Account service unavailable.')
      } finally {
        setSending(false)
      }
    }
  }
  return (
    <form
      className={'card welcome' + (mobile ? ' phone' : '')}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <div className="logo" />
      <h2 id="dialog-title">Welcome to Creators.app</h2>
      <p>{mobile ? 'We’ll text you a 6-digit verification code.' : 'Please sign in or sign up below.'}</p>
      <div className="label-row">
        <label htmlFor="contact">{mobile ? 'Mobile number' : 'Email'}</label>
        <button type="button" disabled={sending} onClick={() => changeStep(mobile ? 'email' : 'phone')}>
          {mobile ? <Mail size={14} /> : <Smartphone size={14} />}
          {mobile ? 'Use Email' : 'Use Mobile Number'}
        </button>
      </div>
      <input
        key={step}
        id="contact"
        disabled={sending}
        type={mobile ? 'tel' : 'email'}
        autoComplete={mobile ? 'tel' : 'email'}
        value={mobile ? phone : email}
        placeholder={mobile ? '+91 00000 00000' : 'you@email.com'}
        aria-invalid={!!error}
        onChange={(e) => {
          setError('')
          if (mobile) {
            const input = e.target.value.replace(/[^\d+ ]/g, '')
            const digits = input
              .replace(/^\+91\s*/, '')
              .replace(/\D/g, '')
              .replace(/^91(?=\d{10}$)/, '')
            setPhone(digits.length === 10 ? '+91 ' + digits.slice(0, 5) + ' ' + digits.slice(5) : input)
          } else setEmail(e.target.value)
        }}
      />
      {error && <ErrorText>{error}</ErrorText>}
      <button className="primary" disabled={sending || (mobile ? number.length < 10 : !id)}>
        {sending ? (mobile ? 'Sending…' : 'Checking…') : mobile ? 'Send Code' : 'Continue with Email'}
      </button>
      {!mobile && (
        <div className="social">
          <button type="button" onClick={() => onSignIn('demo:google')}>
            <FcGoogle size={22} />
            Sign in with Google
          </button>
          <button type="button" onClick={() => onSignIn('demo:apple')}>
            <FaApple color="black" size={22} />
            Sign in with Apple
          </button>
        </div>
      )}
    </form>
  )
}

