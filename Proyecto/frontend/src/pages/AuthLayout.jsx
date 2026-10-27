import { useState } from 'react';

// El logo vive en frontend/public/logo.png
const LOGO_URL = './logo2_L.png';

export default function AuthLayout({ title, subtitle, children, footer, wide = false }) {
  const [logoOk, setLogoOk] = useState(true);

  return (
    <div className={`auth-page${wide ? ' auth-page--wide' : ''}`}>
      <div className="auth-deco" aria-hidden="true">
        <span className="blob blob-1" />
        <span className="blob blob-2" />
        <span className="blob blob-3" />
      </div>

      <section className="auth-brand">
        {logoOk && <img src={LOGO_URL} alt="" className="auth-logo" onError={() => setLogoOk(false)} />}
        <div className="brand brand-xl">Semi<span>Social</span></div>
        <p>Comparte, comenta y chatea con tus amigos.</p>
      </section>

      <main className="auth-main">
        <div className="auth-card">
          <header className="auth-head">
            <h1>{title}</h1>
            {subtitle && <p>{subtitle}</p>}
          </header>
          {children}
          {footer && <div className="auth-foot">{footer}</div>}
        </div>
      </main>
    </div>
  );
}