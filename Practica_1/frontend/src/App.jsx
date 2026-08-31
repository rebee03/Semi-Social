import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Register from "./pages/Auth/Register";
import Login from "./pages/Auth/Login";
import ProfileLayout from "./layouts/ProfileLayout";
import EditProfile from "./pages/Profile/EditProfile";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<Login />} />

        {/* Rutas que comparten el navbar (layout) */}
        <Route element={<ProfileLayout />}>
          <Route path="/perfil" element={<EditProfile />} />
          {/*
            /cartelera y /mi-lista las agrega el equipo cuando terminen sus
            páginas, ej:
            <Route path="/cartelera" element={<Cartelera />} />
            <Route path="/mi-lista" element={<MiLista />} />
          */}
        </Route>
      </Routes>
    </BrowserRouter>
  );
}