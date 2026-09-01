import { useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  Film,
  User,
  Calendar,
  Link as LinkIcon,
  ImagePlus,
  CircleAlert,
  LogOut,
} from "lucide-react";
import { createMovie } from "../../services/movieService";
import { getCurrentUser, logout } from "../../services/authService";
import { isAdmin } from "../../constants/admin";
import "../Auth/Auth.css"; // reutiliza .auth-field / .auth-input / .auth-submit / .auth-error
import "./AdminUpload.css";

const CURRENT_YEAR = new Date().getFullYear();

export default function AdminUpload() {
  const navigate = useNavigate();
  const currentUser = getCurrentUser();
  const fileInputRef = useRef(null);

  const [form, setForm] = useState({
    title: "",
    director: "",
    releaseYear: "",
    contentUrl: "",
    status: "DISPONIBLE",
  });
  const [poster, setPoster] = useState(null);
  const [posterPreview, setPosterPreview] = useState(null);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function handlePosterChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPoster(file);
    setPosterPreview(URL.createObjectURL(file));
  }

  function validate() {
    const next = {};
    if (!form.title.trim()) next.title = "Ingresa el título.";
    if (!form.director.trim()) next.director = "Ingresa el director.";
    const year = Number(form.releaseYear);
    if (!year || year < 1888 || year > CURRENT_YEAR + 5)
      next.releaseYear = "Ingresa un año válido.";
    if (!form.contentUrl.trim())
      next.contentUrl = "Ingresa la URL de contenido.";
    if (!poster) next.poster = "El póster es obligatorio.";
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
      await createMovie({
        title: form.title,
        director: form.director,
        releaseYear: Number(form.releaseYear),
        contentUrl: form.contentUrl,
        status: form.status,
        poster,
      });
      setSuccessMessage(`"${form.title}" se agregó al catálogo.`);
      // Limpiamos el formulario para poder subir otra sin recargar
      setForm({
        title: "",
        director: "",
        releaseYear: "",
        contentUrl: "",
        status: "DISPONIBLE",
      });
      setPoster(null);
      setPosterPreview(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      setServerError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function handleLogout() {
    logout();
    navigate("/login");
  }

  // Protección de la ruta: si alguien que no es el admin entra por URL
  // directa (o sin sesión), lo mandamos a login. Esto es solo control de
  // UI (el backend no valida roles), pero evita el acceso accidental.
  // Va DESPUÉS de todos los hooks, nunca antes.
  if (!isAdmin(currentUser)) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="admin-page">
      <button
        className="admin-page__logout"
        onClick={handleLogout}
        type="button"
        title="Cerrar sesión"
      >
        {currentUser.profile_photo_url_full ? (
          <img
            src={currentUser.profile_photo_url_full}
            alt={currentUser.name}
            className="admin-page__logout-avatar"
          />
        ) : (
          <User size={15} />
        )}
        <LogOut size={15} />
      </button>

      <div className="admin-card">
        <h2 className="admin-card__title">Panel Admin — Subir película</h2>
        <p className="admin-card__subtitle">
          Agrega un nuevo título al catálogo de CloudCinema.
        </p>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          {/* Póster */}
          <div className="admin-poster-block">
            <div className="admin-poster-block__preview">
              {posterPreview ? (
                <img src={posterPreview} alt="Vista previa del póster" />
              ) : (
                <ImagePlus size={22} />
              )}
            </div>
            <label className="admin-poster-block__label" htmlFor="moviePoster">
              {posterPreview ? "Cambiar póster" : "Elegir póster"}
            </label>
            <input
              ref={fileInputRef}
              id="moviePoster"
              type="file"
              accept="image/*"
              onChange={handlePosterChange}
              style={{ display: "none" }}
            />
          </div>
          {errors.poster && (
            <p className="auth-error">
              <CircleAlert size={16} /> {errors.poster}
            </p>
          )}

          {/* Título */}
          <div>
            <span className="profile-field-label">Título</span>
            <div className="auth-field">
              <span className="auth-field__icon">
                <Film size={17} />
              </span>
              <input
                className={`auth-input ${errors.title ? "auth-input--error" : ""}`}
                type="text"
                name="title"
                value={form.title}
                onChange={handleChange}
                placeholder="Nombre de la película"
              />
            </div>
            {errors.title && (
              <p className="auth-error">
                <CircleAlert size={16} />
                {errors.title}
              </p>
            )}
          </div>

          {/* Director + Año lado a lado */}
          <div className="auth-field-row">
            <div>
              <span className="profile-field-label">Director</span>
              <div className="auth-field">
                <span className="auth-field__icon">
                  <User size={17} />
                </span>
                <input
                  className={`auth-input ${errors.director ? "auth-input--error" : ""}`}
                  type="text"
                  name="director"
                  value={form.director}
                  onChange={handleChange}
                  placeholder="Director"
                />
              </div>
              {errors.director && (
                <p className="auth-error">
                  <CircleAlert size={16} />
                  {errors.director}
                </p>
              )}
            </div>

            <div>
              <span className="profile-field-label">Año</span>
              <div className="auth-field">
                <span className="auth-field__icon">
                  <Calendar size={17} />
                </span>
                <input
                  className={`auth-input ${errors.releaseYear ? "auth-input--error" : ""}`}
                  type="number"
                  name="releaseYear"
                  value={form.releaseYear}
                  onChange={handleChange}
                  placeholder="Ej. 2024"
                />
              </div>
              {errors.releaseYear && (
                <p className="auth-error">
                  <CircleAlert size={16} />
                  {errors.releaseYear}
                </p>
              )}
            </div>
          </div>

          {/* URL de contenido */}
          <div>
            <span className="profile-field-label">
              URL de contenido (YouTube)
            </span>
            <div className="auth-field">
              <span className="auth-field__icon">
                <LinkIcon size={17} />
              </span>
              <input
                className={`auth-input ${errors.contentUrl ? "auth-input--error" : ""}`}
                type="url"
                name="contentUrl"
                value={form.contentUrl}
                onChange={handleChange}
                placeholder="https://youtube.com/..."
              />
            </div>
            {errors.contentUrl && (
              <p className="auth-error">
                <CircleAlert size={16} />
                {errors.contentUrl}
              </p>
            )}
          </div>

          {/* Estado */}
          <div>
            <span className="profile-field-label">Estado</span>
            <select
              className="auth-input admin-select"
              name="status"
              value={form.status}
              onChange={handleChange}
            >
              <option value="DISPONIBLE">Disponible</option>
              <option value="PROXIMO_ESTRENO">Próximo estreno</option>
            </select>
          </div>

          {serverError && <p className="auth-error">{serverError}</p>}
          {successMessage && (
            <p className="profile-success">{successMessage}</p>
          )}

          <button className="auth-submit" type="submit" disabled={submitting}>
            {submitting ? "Subiendo..." : "Subir película"}
          </button>
        </form>
      </div>
    </div>
  );
}
