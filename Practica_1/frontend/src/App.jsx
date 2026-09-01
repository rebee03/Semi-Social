import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Register from "./pages/Auth/Register";
import Login from "./pages/Auth/Login";
import Cartelera from "./pages/Cartelera/Cartelera";
import Playlist from "./pages/Playlist/Playlist";
import Navbar from "./components/Navbar";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<Login />} />
        
        <Route path="/cartelera" element={<><Navbar /><Cartelera /></>} />
        <Route path="/playlist" element={<><Navbar /><Playlist /></>} />
      </Routes>
    </BrowserRouter>
  );
}