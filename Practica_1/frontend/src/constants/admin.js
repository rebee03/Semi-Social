// src/constants/admin.js
//
// El backend no maneja roles de usuario: cualquier cuenta registrada es
// igual a las demás. Para el mini dashboard de admin (requisito de la
// práctica: "usuario administrador quemado"), simplemente "quemamos" en
// el frontend el email de la cuenta que va a tener acceso al panel.
//
// Para que esto funcione, alguien del equipo debe registrar una cuenta
// real con este email exacto usando el formulario normal de /register.
export const ADMIN_EMAIL = "admin@cloudcinema.com";

export function isAdmin(user) {
  return user?.email === ADMIN_EMAIL;
}