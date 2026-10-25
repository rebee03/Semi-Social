export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="auth-page">
      <div className="auth-side">
        <div className="brand brand-lg">Semi<span>Social</span></div>
        <p>Comparte publicaciones, comenta, traduce y chatea con tus amigos. Desplegado 100% en AWS.</p>
      </div>
      <div className="auth-main">
        <div className="card auth-card">
          <h1>{title}</h1>
          {subtitle && <p className="muted">{subtitle}</p>}
          {children}
        </div>
      </div>
    </div>
  );
}
