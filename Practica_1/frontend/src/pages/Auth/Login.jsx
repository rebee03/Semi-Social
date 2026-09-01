import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Mail, Lock, Eye, EyeOff } from "lucide-react";
import AuthLayout from "./AuthLayout";
import { loginUser, saveSession } from "../../services/authService";
import { isAdmin } from "../../constants/admin";
import "./Auth.css";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({ email: "", password: "", rememberMe: false });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");

  const justRegistered = Boolean(location.state?.justRegistered);

  function handleChange(e) {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === "checkbox" ? checked : value }));
  }

  function validate() {
    const next = {};
    if (!EMAIL_REGEX.test(form.email)) next.email = "Ingresa un correo válido.";
    if (!form.password) next.password = "Ingresa tu contraseña.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setServerError("");
    if (!validate()) return;

    setSubmitting(true);
    try {
      // El backend no genera token: solo valida credenciales y devuelve
      // el objeto `user`. Guardamos ese user como la "sesión" del usuario.
      const { user } = await loginUser({
        email: form.email,
        password: form.password,
      });
      saveSession(user);

      // El usuario admin quemado (ver src/constants/admin.js) va directo
      // a su panel de subir películas, sin pasar por el navbar normal.
      navigate(isAdmin(user) ? "/admin" : "/cartelera");
    } catch (err) {
      setServerError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout>
      <h2 className="auth-panel__title">Inicio de Sesión</h2>

      {justRegistered && (
        <p className="auth-panel__subtitle" style={{ color: "var(--cc-gold-soft)" }}>
          Cuenta creada. Ahora inicia sesión.
        </p>
      )}

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {/* Email */}
        <div className="auth-field">
          <span className="auth-field__icon"><Mail size={17} /></span>
          <input
            className={`auth-input ${errors.email ? "auth-input--error" : ""}`}
            type="email"
            name="email"
            placeholder="Correo electrónico"
            value={form.email}
            onChange={handleChange}
          />
        </div>
        {errors.email && <p className="auth-error">{errors.email}</p>}

        {/* Password */}
        <div className="auth-field">
          <span className="auth-field__icon"><Lock size={17} /></span>
          <input
            className={`auth-input ${errors.password ? "auth-input--error" : ""}`}
            type={showPassword ? "text" : "password"}
            name="password"
            placeholder="Contraseña"
            value={form.password}
            onChange={handleChange}
          />
          <button
            type="button"
            className="auth-field__toggle"
            onClick={() => setShowPassword((v) => !v)}
            aria-label="Mostrar u ocultar contraseña"
          >
            {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </div>
        {errors.password && <p className="auth-error">{errors.password}</p>}

        <div className="auth-checkline">
          <label className="auth-checkbox">
            <input
              type="checkbox"
              name="rememberMe"
              checked={form.rememberMe}
              onChange={handleChange}
            />
            Recordarme
          </label>
          <a href="/forgot-password" className="auth-link">¿Has olvidado tu contraseña?</a>
        </div>

        {serverError && <p className="auth-error">{serverError}</p>}

        <button className="auth-submit" type="submit" disabled={submitting}>
          {submitting ? "Ingresando..." : "Iniciar sesión"}
        </button>

        <p className="auth-panel__subtitle" style={{ textAlign: "center", marginTop: 4 }}>
          ¿No tienes cuenta? <Link to="/register" className="auth-link">Regístrate</Link>
        </p>
      </form>
    </AuthLayout>
  );
}