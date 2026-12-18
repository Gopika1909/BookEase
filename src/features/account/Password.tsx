import { useEffect, useRef, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Back, ErrorText } from '../../components/ui'
import { matchesPassword, saveAccount } from './accounts'
import { emailApi } from './api'

export function NewPassword({ token, close }: { token: string; close: () => void }) {
  const [updated, setUpdated] = useState(false)
  return (
    <div className="card">
      <Back onClick={close} />
      {updated ? (
        <>
          <h2 id="dialog-title">Password updated</h2>
          <p>You can now sign in with your new password.</p>
          <button className="primary" onClick={close}>
            Back to Log In
          </button>
        </>
      ) : (
        <Password
          id=""
          create
          token={token}
          forgot={close}
          done={() => {
            history.replaceState(null, '', '#auth')
            setUpdated(true)
          }}
        />
      )}
    </div>
  )
}

export function Password({
  id,
  create,
  forgot,
  done,
  token,
}: {
  id: string
  create: boolean
  forgot: () => void
  done: () => void
  token?: string
}) {
  const [value, setValue] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const active = useRef(true)
  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
    }
  }, [])
  async function submit() {
    if (
      create &&
      !(value.length >= 8 && /[a-z]/i.test(value) && /\d/.test(value) && /[^a-z0-9\s]/i.test(value))
    ) {
      return setError('Password must be 8+ characters and include a letter, a number, and a symbol.')
    }
    setBusy(true)
    try {
      if (token !== undefined) {
        const result = await emailApi('reset', { token, password: value })
        if (!result.email) throw new Error('Unable to save your new password.')
        saveAccount(result.email, { password: undefined })
      } else {
        const result = await emailApi(create ? 'register' : 'login', { email: id, password: value })
        if (!result.approved && !(result.legacy && !create && (await matchesPassword(id, value)))) {
          return setError('Incorrect password. Try again or reset it.')
        }
        if (result.approved) saveAccount(id, { password: undefined })
      }
      if (active.current) done()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to access your account. Please try again.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      <h2 id="dialog-title">
        {token !== undefined ? 'Set a new password' : create ? 'Create a password' : 'Enter your password'}
      </h2>
      <p>
        {token !== undefined
          ? 'Choose a new password for your account.'
          : create
            ? "You're creating a new Creators.app account."
            : 'Welcome back! Enter your password to continue.'}
      </p>
      <div className="password">
        <input
          aria-label="Password"
          type={show ? 'text' : 'password'}
          value={value}
          disabled={busy}
          placeholder={
            token !== undefined ? 'New password' : create ? 'Create a password' : 'Enter your password'
          }
          autoComplete={create ? 'new-password' : 'current-password'}
          aria-invalid={!!error}
          onChange={(e) => {
            setValue(e.target.value)
            setError('')
          }}
        />
        <button
          type="button"
          aria-label={show ? 'Hide password' : 'Show password'}
          onClick={() => setShow(!show)}
        >
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      {error && <ErrorText>{error}</ErrorText>}
      {create ? (
        !error && (
          <div className="hint">Use 8+ characters with a mix of letters, numbers &amp; symbols.</div>
        )
      ) : (
        <button type="button" className="forgot" onClick={forgot}>
          Forgot password?
        </button>
      )}
      <button className="primary" disabled={!value || busy || (create && !!error)}>
        {busy
          ? 'Please wait…'
          : token !== undefined
            ? 'Save new password'
            : create
              ? 'Create Account'
              : 'Log In'}
      </button>
    </form>
  )
}

