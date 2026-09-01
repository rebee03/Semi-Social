import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Register from "./pages/Auth/Register";
import Login from "./pages/Auth/Login";
<<<<<<< HEAD
import Cartelera from "./pages/Cartelera/Cartelera";
import Playlist from "./pages/Playlist/Playlist";
import Navbar from "./components/Navbar";
=======
import ProfileLayout from "./layouts/ProfileLayout";
import EditProfile from "./pages/Profile/EditProfile";
import AdminUpload from "./pages/Profile/AdminUpload";
>>>>>>> develop

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<Login />} />
<<<<<<< HEAD
        
        <Route path="/cartelera" element={<><Navbar /><Cartelera /></>} />
        <Route path="/playlist" element={<><Navbar /><Playlist /></>} />
=======

        {/*
          /admin va SIN navbar/layout: es una pantalla aparte solo para
          el usuario admin quemado (ver src/constants/admin.js). La
          protección real de acceso vive dentro de AdminUpload.jsx.
        */}
        <Route path="/admin" element={<AdminUpload />} />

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
>>>>>>> develop
      </Routes>
    </BrowserRouter>
  );
}