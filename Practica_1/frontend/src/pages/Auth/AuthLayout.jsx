import "./Auth.css";

/**
 * Layout compartido para Registro y Login.
 */
export default function AuthLayout({ children }) {
  return (
    <div className="auth-page">
      <img className="auth-page__bg" src="cinema-bg.jpg" alt="" aria-hidden="true" />
      <div className="auth-page__scrim" />
      <div className="auth-page__vignette" />

      <div className="auth-brandmark">
        <img src="/logo.png" alt="CloudCinema" className="auth-brandmark__icon" />
        <h1 className="auth-brandmark__wordmark">CloudCinema</h1>
        <p className="auth-brandmark__tagline">
          Tu colección de cine, siempre disponible.
        </p>
      </div>

      <div className="auth-panel">{children}</div>
    </div>
  );
}
