import { useState, type CSSProperties } from 'react'
import { Image, Link2, Maximize2, MessageSquare } from 'lucide-react'
import { accountFor, saveAccount } from '../account/accounts'
import { CreatorPage } from './CreatorPage'
import '@fontsource-variable/geist'
import '@fontsource-variable/figtree'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/manrope'
import './website.css'

const colors = { Purple: '#5632ff', Charcoal: '#101010', Orange: '#ff5100', Red: '#fa291c' }
const fonts = ['Geist', 'Figtree', 'DM Sans', 'Manrope']
export function Website({ id, fullPage }: { id: string; fullPage: boolean }) {
  const account = accountFor(id)
  const profile = account?.profile
  const [color, setColor] = useState(account?.color || colors.Purple)
  const [font, setFont] = useState(account?.font || fonts[0])
  const username = profile?.username || 'mayachen'
  const theme = { '--accent': color, '--font': '"' + font + ' Variable"' } as CSSProperties
  const creator = <CreatorPage profile={profile} preview={!fullPage} />
  function finish() {
    saveAccount(id, { color, font })
    location.hash = 'bookings'
  }
  if (fullPage) return <main style={theme}>{creator}</main>
  return (
    <main className="website" style={theme}>
      <h1>Here's your website</h1>
      <p>Preview and customize the look — you can always change this later.</p>
      <div className="site-layout">
        <div className="mini-window">
          <div className="browser-bar">
            ● ● ● <span>creators.app/{username}</span>
            <a href="#creator" aria-label="Open full website" title="Open full website">
              <Maximize2 size={16} />
            </a>
          </div>
          {creator}
        </div>
        <aside>
          <section>
            <h2>Make it yours</h2>
            <p>Pick a look for your site. You can change this anytime.</p>
            <h3>Color</h3>
            <div className="swatches">
              {Object.entries(colors).map(([key, value]) => (
                <button key={key} aria-pressed={color === value} onClick={() => setColor(value)}>
                  <span style={{ background: value }} />
                  {key}
                </button>
              ))}
            </div>
            <h3>Font</h3>
            {fonts.map((f) => (
              <button
                className="font-choice"
                key={f}
                aria-pressed={font === f}
                style={{ fontFamily: '"' + f + ' Variable"' }}
                onClick={() => setFont(f)}
              >
                Aa　{f}
              </button>
            ))}
          </section>
          <section className="benefits">
            <div>
              <Image size={18} />
              Post exclusive content for your subscribers
            </div>
            <div>
              <MessageSquare size={18} />
              Sell memberships &amp; one-off unlocks
            </div>
            <div>
              <Link2 size={18} />
              Replace every other bio link with this one
            </div>
          </section>
        </aside>
      </div>
      <footer>
        <button className="primary" onClick={finish}>
          Complete Building the Website
        </button>
        <button onClick={() => (location.hash = 'bookings')}>Skip to Dashboard</button>
      </footer>
    </main>
  )
}

