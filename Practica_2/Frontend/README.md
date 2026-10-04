# 🚀 TaskFlow + CloudDrive - Frontend (React + TypeScript)
**Seminario de Sistemas 1 - Grupo 12**

Cliente web estático desarrollado con **React 18, TypeScript, Vite y Lucide Icons**, diseñado para desplegarse en **Amazon S3** y **Azure Blob Storage**.

---

## 🛠️ Tecnologías Utilizadas
- **Framework:** React 18 + TypeScript
- **Bundler:** Vite
- **Iconos:** Lucide React
- **Estilos:** Custom Modern Glassmorphic Design System (CSS Vanilla)
- **Routing:** React Router DOM v6

---

## 💻 Ejecución Local

### 1. Instalar dependencias
```bash
npm install
```

### 2. Iniciar servidor de desarrollo
```bash
npm run dev
```
La aplicación abrirá por defecto en `http://localhost:5173`.

---

## 📦 Compilación para la Nube (S3 / Azure Blob)

Para generar los archivos estáticos que se subirán al Bucket de Amazon S3 (`practica2Semi1b1s2026paginawebg12`) o al contenedor de Azure Blob Storage (`$web`):

```bash
npm run build
```
Los archivos optimizados se generarán en la carpeta **`dist/`**.

---

## 🐳 Ejecución con Contenedores (Docker / Podman)

### 1. Construir la imagen:
```bash
podman build -t samashoas/taskflow-frontend:latest .
```

### 2. Ejecutar contenedor:
```bash
podman run -d -p 8080:80 --name taskflow-frontend-app samashoas/taskflow-frontend:latest
```

---

## ⚙️ Configuración del Backend

La aplicación cuenta con un selector dinámico en el encabezado (Navbar) que permite cambiar en caliente la URL del Backend / Load Balancer sin necesidad de recompilar:
- **Node.js Local:** `http://localhost:3000`
- **Python Local:** `http://localhost:5000`
- **Azure Load Balancer:** `http://<IP_PUBLICA_AZURE_ALB>`
- **AWS Load Balancer:** `http://<DNS_ALB_AWS>`
