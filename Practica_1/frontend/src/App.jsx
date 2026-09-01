import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Register from "./pages/Auth/Register";
import Login from "./pages/Auth/Login";
import ProfileLayout from "./layouts/ProfileLayout";
import EditProfile from "./pages/Profile/EditProfile";
import AdminUpload from "./pages/Profile/AdminUpload";
import Cartelera from "./pages/Cartelera/Cartelera";
import Playlist from "./pages/Playlist/Playlist";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<Login />} />
        <Route path="/admin" element={<AdminUpload />} />
        
        <Route element={<ProfileLayout />}>
          <Route path="/perfil" element={<EditProfile />} />
          <Route path="/cartelera" element={<Cartelera />} />
          <Route path="/mi-lista" element={<Playlist />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}