import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { User, Lock, Camera } from "lucide-react";
import { updateProfile } from "../../services/authService";
import "../Auth/Auth.css"; // reutiliza .auth-field / .auth-input / .auth-submit / .auth-error
import "./EditProfile.css";

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("cc_user")) || {};
  } catch {
    return {};
  }
}

export default function EditProfile() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const currentUser = getStoredUser();

  const [fullName, setFullName] = useState(currentUser.fullName || "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [profilePhoto, setProfilePhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(currentUser.profilePhotoUrl || null);

  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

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
              <p className="auth-error">{errors.currentPassword}</p>
            )}
          </div>

          {serverError && <p className="auth-error">{serverError}</p>}
          {successMessage && <p className="profile-success">{successMessage}</p>}

          <button className="auth-submit" type="submit" disabled={submitting}>
            {submitting ? "Guardando..." : "Guardar cambios"}
          </button>

          <button
            type="button"
            className="auth-link"
            style={{ background: "none", border: "none", cursor: "pointer", margin: "0 auto" }}
            onClick={() => navigate(-1)}
          >
            Cancelar
          </button>
        </form>
      </div>
    </div>
  );
}
