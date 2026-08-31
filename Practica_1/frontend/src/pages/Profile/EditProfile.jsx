import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { User, Lock, Camera, Mail, Fingerprint, Film, ListVideo, ArrowRight, CircleCheck, CircleAlert } from "lucide-react";
import { updateProfile, getCurrentUser } from "../../services/authService";
import { getPlaylist } from "../../services/playlistService";
import "../Auth/Auth.css"; // reutiliza .auth-field / .auth-input / .auth-submit / .auth-error
import "./EditProfile.css";

export default function EditProfile() {
  const fileInputRef = useRef(null);
  const currentUser = getCurrentUser() || {};

  const [fullName, setFullName] = useState(currentUser.name || "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [profilePhoto, setProfilePhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(currentUser.profile_photo_url_full || null);

  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Resumen de la playlist para el panel derecho
  const [playlistCount, setPlaylistCount] = useState(null);
  const [playlistError, setPlaylistError] = useState(false);

  useEffect(() => {
    getPlaylist()
      .then((movies) => setPlaylistCount(movies.length))
      .catch(() => setPlaylistError(true));
  }, []);

  function handlePhotoChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setProfilePhoto(file);
    setPhotoPreview(URL.createObjectURL(file));
  }

  function validate() {
    const next = {};
    if (!fullName.trim()) next.fullName = "El nombre no puede estar vacío.";
    if (!currentPassword)
      next.currentPassword = "Ingresa tu contraseña actual para guardar los cambios.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setServerError("");
    setSuccessMessage("");
    if (!validate()) return;

    setSubmitting(true);
    try {
      const { user } = await updateProfile({
        fullName,
        profilePhoto,
        currentPassword,
      });

      localStorage.setItem("cc_user", JSON.stringify(user));
      setSuccessMessage("Perfil actualizado correctamente.");
      setCurrentPassword(""); // por seguridad, no la dejamos en el input
    } catch (err) {
      setServerError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="profile-page">
      <img className="profile-page__bg" src="cinema2.jpg" alt="" aria-hidden="true" />
      <div className="profile-grid">
        {/* ---------- Columna izquierda: tarjeta de edición ---------- */}
        <div className="profile-card">
          <h2 className="profile-card__title">Editar perfil</h2>
          <p className="profile-card__subtitle">
            Solo puedes cambiar tu nombre y tu foto de perfil.
          </p>

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            {/* Foto de perfil */}
            <div className="profile-avatar-block">
              <div className="profile-avatar-block__preview">
                {photoPreview ? (
                  <img src={photoPreview} alt="Foto de perfil" />
                ) : (
                  <User size={34} />
                )}
              </div>
              <label className="profile-avatar-block__label" htmlFor="editProfilePhoto">
                <Camera size={14} style={{ verticalAlign: "-2px", marginRight: 4 }} />
                Cambiar foto
              </label>
              <input
                ref={fileInputRef}
                id="editProfilePhoto"
                type="file"
                accept="image/*"
                capture="user"
                onChange={handlePhotoChange}
                style={{ display: "none" }}
              />
            </div>

            <hr className="profile-divider" />

            {/* Email (solo lectura) */}
            <div>
              <span className="profile-field-label">Correo electrónico</span>
              <div className="auth-field">
                <span className="auth-field__icon"><Mail size={17} /></span>
                <input
                  className="auth-input auth-input--readonly"
                  type="email"
                  value={currentUser.email || ""}
                  readOnly
                  disabled
                />
              </div>
            </div>

            {/* Nombre completo */}
            <div>
              <span className="profile-field-label">Nombre completo</span>
              <div className="auth-field">
                <span className="auth-field__icon"><User size={17} /></span>
                <input
                  className={`auth-input ${errors.fullName ? "auth-input--error" : ""}`}
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Tu nombre completo"
                />
              </div>
              {errors.fullName && <p className="auth-error">{errors.fullName}</p>}
            </div>

            {/* Contraseña actual (obligatoria para guardar) */}
            <div>
              <span className="profile-field-label">Confirma tu contraseña actual</span>
              <div className="auth-field">
                <span className="auth-field__icon"><Lock size={17} /></span>
                <input
                  className={`auth-input ${errors.currentPassword ? "auth-input--error" : ""}`}
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Contraseña actual"
                />
              </div>
              {errors.currentPassword && (
                <p className="pass-error"><CircleAlert size={16}/>{errors.currentPassword}</p>
              )}
            </div>


            {serverError && <p className="auth-error"><CircleAlert size={16}/>{serverError}</p>}
            {successMessage && <p className="profile-success"><CircleCheck size={16}/>{successMessage}</p>}

            <button className="auth-submit" type="submit" disabled={submitting}>
              {submitting ? "Guardando..." : "Guardar cambios"}
            </button>
          </form>
        </div>

        {/* ---------- Columna derecha: accesos rápidos + resumen ---------- */}
        <div className="profile-side">
          <div className="profile-panel">
            <h3 className="profile-panel__title">Tu cuenta</h3>
            <div className="profile-panel__row">
              <span className="profile-panel__row-label">
                <Fingerprint size={15} /> ID de usuario
              </span>
              <span className="profile-panel__row-value">{currentUser.id ?? "—"}</span>
            </div>
            <div className="profile-panel__row">
              <span className="profile-panel__row-label">
                <ListVideo size={15} /> Películas en tu lista
              </span>
              <span className="profile-panel__row-value">
                {playlistError ? "—" : playlistCount ?? "…"}
              </span>
            </div>
          </div>

          <div className="profile-panel profile-panel--links">
            <h3 className="profile-panel__title">Accesos rápidos</h3>
            <Link to="/cartelera" className="profile-quicklink">
              <span className="profile-quicklink__icon"><Film size={18} /></span>
              <span className="profile-quicklink__text">
                <strong>Cartelera</strong>
                <small>Explora el catálogo completo</small>
              </span>
              <ArrowRight size={16} className="profile-quicklink__arrow" />
            </Link>
            <Link to="/mi-lista" className="profile-quicklink">
              <span className="profile-quicklink__icon"><ListVideo size={18} /></span>
              <span className="profile-quicklink__text">
                <strong>Mi lista</strong>
                <small>Tus películas guardadas</small>
              </span>
              <ArrowRight size={16} className="profile-quicklink__arrow" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}