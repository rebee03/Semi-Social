import { useState } from 'react';
import ThemeToggle from '../components/ThemeToggle';

// El logo vive en frontend/public/logo.png
const LOGO_URL_LIGHT = './logo2_L.png';
const LOGO_URL_DARK = './logo2_D.png';

export default function AuthLayout({ title, subtitle, children, footer, wide = false }) {
  const [logoOk, setLogoOk] = useState(true);

  return (
    <div className={`auth-page${wide ? ' auth-page--wide' : ''}`}>
      <ThemeToggle className="auth-theme" />
      <div className="auth-deco" aria-hidden="true">
        <span className="blob blob-1" />
        <span className="blob blob-2" />
        <span className="blob blob-3" />
      </div>

      <section className="auth-brand">
                {logoOk && (
          <>
            <img src={LOGO_URL_LIGHT} alt="" className="auth-logo logo-light" onError={() => setLogoOk(false)} />
            <img src={LOGO_URL_DARK} alt="" className="auth-logo logo-dark" onError={() => setLogoOk(false)} />
          </>
        )}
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
