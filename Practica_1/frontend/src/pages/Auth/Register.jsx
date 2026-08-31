import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { User, Mail, Lock, Eye, EyeOff, ImagePlus } from "lucide-react";
import AuthLayout from "./AuthLayout";
import { registerUser } from "../../services/authService";
import "./Auth.css";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Register() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
    acceptTerms: false,
  });
  const [profilePhoto, setProfilePhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");

  function handleChange(e) {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  function handlePhotoChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setProfilePhoto(file);
    setPhotoPreview(URL.createObjectURL(file));
  }

  function validate() {
    const next = {};
    if (!form.fullName.trim()) next.fullName = "Ingresa tu nombre completo.";
    if (!EMAIL_REGEX.test(form.email)) next.email = "Ingresa un correo válido.";
    if (form.password.length < 8)
      next.password = "La contraseña debe tener al menos 8 caracteres.";
    if (form.confirmPassword !== form.password)
      next.confirmPassword = "Las contraseñas no coinciden.";
    if (!form.acceptTerms)
      next.acceptTerms = "Debes aceptar los términos para continuar.";
    // El backend exige la foto de perfil (archivo o Base64). La validamos
    // aquí también para no gastar una petición si falta.
    if (!profilePhoto)
      next.profilePhoto = "La foto de perfil es obligatoria.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setServerError("");
    if (!validate()) return;

    setSubmitting(true);
    try {
      await registerUser({
        fullName: form.fullName,
        email: form.email,
        password: form.password,
        confirmPassword: form.confirmPassword,
        profilePhoto,
      });
      navigate("/login", { state: { justRegistered: true } });
    } catch (err) {
      setServerError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout>
      <h2 className="auth-panel__title">Crea tu cuenta</h2>

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {/* Nombre completo */}
        <div className="auth-field">
          <span className="auth-field__icon">
            <User size={17} />
          </span>
          <input
            className={`auth-input ${errors.fullName ? "auth-input--error" : ""}`}
            type="text"
            name="fullName"
            placeholder="Nombre completo"
            value={form.fullName}
            onChange={handleChange}
          />
        </div>
        {errors.fullName && <p className="auth-error">{errors.fullName}</p>}

        {/* Email */}
        <div className="auth-field">
          <span className="auth-field__icon">
            <Mail size={17} />
          </span>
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

                {/* Password + Confirm password lado a lado */}
        <div className="auth-field-row">
          <div>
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
          </div>

          <div>
            <div className="auth-field">
              <span className="auth-field__icon"><Lock size={17} /></span>
              <input
                className={`auth-input ${errors.confirmPassword ? "auth-input--error" : ""}`}
                type={showConfirm ? "text" : "password"}
                name="confirmPassword"
                placeholder="Confirmar"
                value={form.confirmPassword}
                onChange={handleChange}
              />
              <button
                type="button"
                className="auth-field__toggle"
                onClick={() => setShowConfirm((v) => !v)}
                aria-label="Mostrar u ocultar confirmación de contraseña"
              >
                {showConfirm ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            {errors.confirmPassword && <p className="auth-error">{errors.confirmPassword}</p>}
          </div>
        </div>

        {/* Foto de perfil: elegir archivo o capturar */}
        <div className="auth-avatar">
          <div className="auth-avatar__preview">
            {photoPreview ? (
              <img
                src={photoPreview}
                alt="Vista previa de perfil"
                style={{
                  width: "100%",
                  height: "100%",
                  borderRadius: "50%",
                  objectFit: "cover",
                }}
              />
            ) : (
              <ImagePlus size={20} />
            )}
          </div>
          <div className="auth-avatar__actions">
            <label className="auth-avatar__label" htmlFor="profilePhoto">
              {photoPreview
                ? "Cambiar foto de perfil"
                : "Agregar foto de perfil"}
            </label>
            <p className="auth-avatar__hint">
              Puedes elegir un archivo o tomar una foto
            </p>
            <input
              ref={fileInputRef}
              id="profilePhoto"
              type="file"
              accept="image/*"
              capture="user"
              onChange={handlePhotoChange}
              style={{ display: "none" }}
            />
          </div>
        </div>
        {errors.profilePhoto && <p className="auth-error">{errors.profilePhoto}</p>}

        <div className="auth-checkline">
          <label className="auth-checkbox">
            <input type="checkbox" name="rememberMe" onChange={handleChange} />
            Recordarme
          </label>
        </div>

        <div className="auth-checkline">
          <label className="auth-checkbox">
            <input
              type="checkbox"
              name="acceptTerms"
              checked={form.acceptTerms}
              onChange={handleChange}
            />
            Acepto los <a href="/terms">Términos de Servicio</a> y la{" "}
            <a href="/privacy">Política de Privacidad</a>
          </label>
        </div>
        {errors.acceptTerms && (
          <p className="auth-error">{errors.acceptTerms}</p>
        )}

        {serverError && <p className="auth-error">{serverError}</p>}

        <button className="auth-submit" type="submit" disabled={submitting}>
          {submitting ? "Creando cuenta..." : "Registrarse"}
        </button>

        <p className="auth-panel__subtitle">
          ¿Ya tienes una cuenta?{" "}
          <Link to="/login" className="auth-link">
            Inicia sesión
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}