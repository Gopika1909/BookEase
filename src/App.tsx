import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { accountFor } from './features/account/accounts'
import { Auth } from './features/account/Auth'
import { NewPassword } from './features/account/Password'
import { ProfileForm } from './features/account/Profile'
import { Website } from './features/website/Website'
import { Overlay } from './components/ui'
import { Dashboard } from './features/dashboard/Dashboard'
import { Landing } from './features/landing/Landing'

export default function App() {
  const [screen, setScreen] = useState(location.hash.slice(1) || 'landing')
  const [id, setId] = useState(sessionStorage.getItem('creator') || 'demo')
  const [soft, setSoft] = useState(true)
  const blockNavigation = useRef<((target: string) => boolean) | null>(null)
  useEffect(() => {
    function navigate() {
      const target = location.hash.slice(1) || 'landing'
      if (blockNavigation.current?.(target)) return
      function showPage() {
        if ((location.hash.slice(1) || 'landing') !== target) return
        setScreen(target)
        setSoft(target === 'auth')
        window.scrollTo(0, 0)
      }
      const enteringBookings = target === 'bookings' && (screen === 'auth' || screen === 'website')
      const leavingBookings = screen === 'bookings' && (target === 'auth' || target === 'landing')
      if (
        (enteringBookings || leavingBookings) &&
        document.startViewTransition &&
        window.matchMedia('(prefers-reduced-motion: no-preference)').matches
      ) {
        // Render before the transition snapshot.
        document.startViewTransition(() => flushSync(showPage))
      } else showPage()
    }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [screen])
  function close() {
    location.hash = ''
    setSoft(true)
    sessionStorage.removeItem('creator')
    setId('demo')
  }
  function signedIn(identity: string) {
    setId(identity)
    sessionStorage.setItem('creator', identity)
    setSoft(false)
    const account = accountFor(identity)
    const returning =
      account?.profile || (account && identity.endsWith('@example.com') && !account.password)
    location.hash = returning ? 'bookings' : 'profile'
  }
  if (screen === 'website' || screen === 'creator')
    return <Website id={id} fullPage={screen === 'creator'} />
  if (screen.startsWith('reset-password/')) {
    const backToLogin = () => {
      sessionStorage.removeItem('creator')
      setId('demo')
      setScreen('auth')
      setSoft(true)
      location.replace('#auth')
    }
    return (
      <>
        <Landing start={backToLogin} />
        <Overlay soft={false} onClose={backToLogin}>
          <NewPassword key={screen} token={screen.slice('reset-password/'.length)} close={backToLogin} />
        </Overlay>
      </>
    )
  }
  if (
    [
      'home',
      'bookings',
      'booking-setup',
      'calls',
      'live',
      'availability',
      'settings',
      'pricing',
      'booking-page',
    ].includes(screen)
  )
    return <Dashboard id={id} screen={screen} logout={close} blockNavigation={blockNavigation} />
  return (
    <>
      <Landing start={() => (location.hash = 'auth')} />
      {(screen === 'profile' || screen === 'auth') && (
        <Overlay
          soft={soft && screen === 'auth'}
          onClose={
            screen === 'profile' && accountFor(id)?.profile ? () => (location.hash = 'website') : close
          }
        >
          {screen === 'auth' ? (
            <Auth onSignIn={signedIn} onSoftChange={setSoft} />
          ) : (
            <ProfileForm id={id} done={() => (location.hash = 'website')} />
          )}
        </Overlay>
      )}
    </>
  )
}

