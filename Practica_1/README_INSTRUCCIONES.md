# CloudCinema - Guía de Inicio Rápido de Backends

Esta guía detalla los pasos para levantar y ejecutar de manera local o mediante contenedores los dos servidores backend del proyecto: **Node.js (TypeScript)** y **Python (Flask)**.

---

## 📋 Requisitos Previos Generales
1. Tener acceso al bucket de S3 (`practica1-images-g12`) y a la base de datos RDS de PostgreSQL.
2. Contar con tus credenciales de acceso de AWS (`AWS_ACCESS_KEY_ID` y `AWS_SECRET_ACCESS_KEY`).
3. Crear un archivo `.env` en la raíz de cada backend (`backend_node/` y `backend_python/`) utilizando la siguiente plantilla:

```env
PORT=3000   # Usa 5000 para el backend de Python
DB_HOST=cloudcinema-db.c27wywio2vzf.us-east-1.rds.amazonaws.com
DB_USER=cc_app
DB_PASSWORD=cc-app!
DB_NAME=cloudcinema
DB_PORT=5432

AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=tu_access_key_id
AWS_SECRET_ACCESS_KEY=tu_secret_access_key
AWS_BUCKET_NAME=practica1-images-g12
```
*⚠️ IMPORTANTE: No dejes comentarios al lado de las variables en el archivo `.env` (ej. `PORT=3000 # comentario`), ya que esto puede causar errores de lectura en las librerías del backend.*

---

## 🟢 1. Backend Node.js (TypeScript)

### Opción A: Ejecución Nativa
Requieres Node.js v18 o superior.

1. Entra a la carpeta e instala las dependencias:
   ```bash
   cd backend_node
   npm install
   ```
2. **Modo Desarrollo** (con recarga automática al modificar código):
   ```bash
   npm run dev
   ```
3. **Modo Producción** (compila TypeScript a JavaScript y lo ejecuta):
   ```bash
   npm run build
   npm start
   ```

### Opción B: Ejecución con Contenedores (Docker / Podman)
1. Construir la imagen:
   ```bash
   docker build -t cloudcinema-node .
   ```
2. Ejecutar el contenedor:
   ```bash
   docker run -d -p 3000:3000 --env-file .env --name cloudcinema-node-app cloudcinema-node
   ```
   *(Si utilizas Podman en Windows, realiza las peticiones a `http://<IP_DE_LA_VM_WSL>:3000/...`)*

---

## 🐍 2. Backend Python (Flask)

### Opción A: Ejecución Nativa
*Se recomienda usar Python 3.11 o 3.12 estable.*

1. Entra a la carpeta de Python:
   ```bash
   cd backend_python
   ```
2. Crea y activa tu entorno virtual:
   * **En Windows:**
     ```bash
     py -3.12 -m venv venv
     venv\Scripts\activate
     ```
   * **En Linux/macOS:**
     ```bash
     python3 -m venv venv
     source venv/bin/activate
     ```
3. Instala las dependencias:
   * Si Windows bloquea el instalador estándar (`pip.exe`), corre la instalación como módulo de Python:
     ```bash
     python -m pip install -r requirements.txt
     ```
4. Ejecuta el servidor:
   ```bash
   python app.py
   ```

### Opción B: Ejecución con Contenedores (Docker / Podman)
1. Construir la imagen:
   ```bash
   docker build -t cloudcinema-python .
   ```
2. Ejecutar el contenedor:
   ```bash
   docker run -d -p 5000:5000 --env-file .env --name cloudcinema-python-app cloudcinema-python
   ```

---

## 🛠️ Solución a Errores Comunes

### 1. Error: `ModuleNotFoundError: No module named 'psycopg2'`
Este error ocurre en Windows si estás usando una versión experimental de Python (como Python 3.14) que no cuenta con binarios precompilados de PostgreSQL. 
* **Solución:** Descarga e instala **Python 3.12** desde la Microsoft Store, borra tu carpeta `venv` vieja y vuelve a crearla usando el comando `py -3.12 -m venv venv`.

### 2. Error: `Connection terminated due to connection timeout` en el contenedor
Si tus peticiones desde el contenedor hacia la base de datos RDS se quedan colgadas y devuelven timeout (pero ejecutando el backend de forma nativa sí funciona), es por un problema de tamaño de paquetes de red (MTU) de WSL2 en Windows.
* **Solución:**
  1. Ve a tu carpeta de usuario en Windows (`C:\Users\tu-usuario`) y crea un archivo de texto llamado `.wslconfig`.
  2. Escribe esto adentro y guarda el archivo:
     ```ini
     [wsl2]
     mtu=1400
     ```
  3. Abre PowerShell en Windows y reinicia WSL con: `wsl --shutdown` (luego inicia Podman/Docker de nuevo).
