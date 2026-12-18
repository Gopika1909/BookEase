export function Landing({ start }: { start: () => void }) {
  return (
    <div className="landing">
      <header>
        <div className="brand-placeholder" />
        <nav>
          {[1, 2, 3, 4].map((n) => (
            <span key={n}>Nav {n}</span>
          ))}
        </nav>
        <div className="actions">
          <button onClick={start}>Sign In</button>
          <button className="join" onClick={start}>
            Join as a Creator
          </button>
        </div>
      </header>
      <main>
        <div className="eyebrow">Placeholder eyebrow text</div>
        <h1>Lo-Fi Dummy Headline Goes Here</h1>
        <p>
          Placeholder supporting copy for the dummy landing page. This text stands in for real messaging
          until content is finalized.
        </p>
        <div className="cta">
          <button onClick={start}>Get Started</button>
          <button
            onClick={() => document.getElementById('placeholder')?.scrollIntoView({ behavior: 'smooth' })}
          >
            Learn More
          </button>
        </div>
        <div id="placeholder">Image placeholder</div>
      </main>
    </div>
  )
}

