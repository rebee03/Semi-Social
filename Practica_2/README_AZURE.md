# ☁️ Guía de Implementación y Despliegue en Microsoft Azure
## Práctica 2: TaskFlow + CloudDrive
**Seminario de Sistemas 1 - Grupo 12**

Esta guía contiene la hoja de ruta detallada y los pasos técnicos para implementar y desplegar todos los servicios de **Microsoft Azure** requeridos en la práctica (Ponderación total de Azure: **40 pts** + Evidencias). Puedes ir marcando las casillas `[X]` conforme vayas completando cada etapa.

---

## 📊 Resumen de Puntos en Azure

| Componente / Servicio | Puntos Rúbrica | Estado |
|---|---|:---:|
| **Azure Virtual Machines (Node.js & Python)** | 14 pts | `[ ]` |
| **Azure Blob Storage (Hosting & Archivos)** | 6 pts | `[ ]` |
| **Azure Load Balancer (ELB equivalente)** | 8 pts | `[ ]` |
| **Azure Functions + API Management** | 12 pts | `[ ]` |
| **Total Servicios Azure** | **40 pts** | |

---

## 🔹 Fase 1: Almacenamiento (Azure Blob Storage) `[6 pts]`

### 1.1. Crear Cuenta de Almacenamiento (Storage Account)
- [ ] Entrar al Portal de Azure y buscar **Storage accounts** -> **Create**.
- [ ] **Suscripción y Grupo de Recursos:** Seleccionar o crear un Resource Group (ej. `RG_TaskFlow_G12`).
- [ ] **Nombre de la cuenta:** Minúsculas y números (ej. `taskflowstorageg12`).
- [ ] **Región:** Misma que tus VMs (ej. `East US` o `East US 2`).
- [ ] **Redundancia:** LRS (Locally-redundant storage - más económico).
- [ ] **Pestaña Advanced:** Asegurarse de marcar **"Allow Blob anonymous access"** (Permitir acceso anónimo a blobs) en `Enabled`.

### 1.2. Crear Contenedor de Archivos (CloudDrive)
- [ ] En el Storage Account, ir a **Data storage** -> **Containers** -> **+ Container**.
- [ ] **Nombre exacto:** `practica2semi1b1s2026archivosg12` *(Sección B, Grupo 12)*.
- [ ] **Nivel de acceso anónimo (Anonymous access level):** Seleccionar **Blob (anonymous read access for blobs only)**.
- [ ] Guardar y verificar que el contenedor permita acceso público a las URLs de los archivos.

### 1.3. Contenedor de Hosting Web Estático (Frontend)
- [ ] En el menú lateral del Storage Account, ir a **Data storage** -> **Static website**.
- [ ] Habilitar (**Enabled**).
- [ ] **Index document name:** `index.html`.
- [ ] **Error document path:** `index.html` (o `404.html`).
- [ ] Guardar. Copiar la URL del **Primary endpoint** (este será tu frontend público en Azure).
- [ ] Subir los archivos compilados del frontend al contenedor especial creado automáticamente llamado `$web` (o al contenedor `practica2semi1b1s2026paginawebg12` según el requerimiento).

---

## 🔹 Fase 2: Cómputo (Azure Virtual Machines) `[14 pts]`

Se deben desplegar 2 servidores con exactamente las mismas funcionalidades: uno en **Node.js (TypeScript)** y otro en **Python (Flask)**.

### 2.1. Configuración de Red y Seguridad (VNet & NSG)
- [ ] Crear una **Virtual Network (VNet)** con su subred por defecto.
- [ ] En el **Network Security Group (NSG)** asociado, agregar reglas de entrada (Inbound security rules):
  - [ ] **SSH (Puerto 22)**: Origen: Any / Tu IP -> Destino: Any.
  - [ ] **HTTP (Puerto 80)**: Para tráfico web.
  - [ ] **Puerto 3000**: Para el backend de Node.js.
  - [ ] **Puerto 5000**: Para el backend de Python.

### 2.2. Despliegue de VM 1 (Backend Node.js)
- [ ] Crear VM con imagen **Ubuntu 22.04 LTS** o **24.04 LTS** (tamaño `Standard_B1s` o `Standard_B2s`).
- [ ] Conectarse por SSH a la VM:
  ```bash
  ssh azureuser@<IP_PUBLICA_VM_NODE>
  ```
- [ ] Instalar dependencias del sistema:
  ```bash
  sudo apt update && sudo apt upgrade -y
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt install -y nodejs git
  ```
- [ ] Clonar el repositorio y entrar a la carpeta de Node:
  ```bash
  git clone <URL_REPOSITORIO>
  cd SEMINARIO1_B_2S2026_G12/Practica_2/Backend_Node
  ```
- [ ] Crear y configurar el archivo `.env`:
  ```env
  PORT=3000
  DB_HOST=taskflow.c5s8ccic2qh4.us-east-2.rds.amazonaws.com
  DB_USER=postgres
  DB_PASSWORD="taskflow123#"
  DB_NAME=postgres
  DB_PORT=5432
  ```
- [ ] Instalar paquetes, compilar y ejecutar (usando PM2 para mantenerlo activo en segundo plano):
  ```bash
  npm install
  sudo npm install -g pm2
  npm run build
  pm2 start dist/index.js --name "taskflow-node"
  pm2 save
  pm2 startup
  ```
- [ ] Probar localmente y desde navegador: `http://<IP_PUBLICA_VM_NODE>:3000/health` (debe responder `{"status":"ok","backend":"node"}`).

### 2.3. Despliegue de VM 2 (Backend Python)
- [ ] Crear una segunda VM con **Ubuntu** en la misma red virtual.
- [ ] Conectarse por SSH a la VM:
  ```bash
  ssh azureuser@<IP_PUBLICA_VM_PYTHON>
  ```
- [ ] Instalar Python y utilidades:
  ```bash
  sudo apt update && sudo apt upgrade -y
  sudo apt install -y python3 python3-pip python3-venv git
  ```
- [ ] Clonar el repositorio y entrar a la carpeta de Python:
  ```bash
  git clone <URL_REPOSITORIO>
  cd SEMINARIO1_B_2S2026_G12/Practica_2/Backend_Python
  ```
- [ ] Crear el entorno virtual e instalar dependencias:
  ```bash
  python3 -m venv venv
  source venv/bin/activate
  pip install -r requirements.txt
  pip install gunicorn
  ```
- [ ] Crear y configurar el archivo `.env`:
  ```env
  PORT=5000
  DB_HOST=taskflow.c5s8ccic2qh4.us-east-2.rds.amazonaws.com
  DB_USER=postgres
  DB_PASSWORD="taskflow123#"
  DB_NAME=postgres
  DB_PORT=5432
  ```
- [ ] Levantar el servidor en segundo plano con PM2 o Gunicorn:
  ```bash
  sudo npm install -g pm2
  pm2 start "venv/bin/gunicorn -w 2 -b 0.0.0.0:5000 app:app" --name "taskflow-python"
  pm2 save
  ```
- [ ] Probar localmente y desde navegador: `http://<IP_PUBLICA_VM_PYTHON>:5000/health` (debe responder `{"status":"ok","backend":"python"}`).

---

## 🔹 Fase 3: Alta Disponibilidad (Azure Load Balancer) `[8 pts]`

El balanceador debe recibir las peticiones públicas y repartir el tráfico equitativamente entre la VM de Node.js y la VM de Python.

### 3.1. Crear Azure Load Balancer
- [ ] Buscar en Azure **Load balancers** -> **+ Create**.
- [ ] **Resource Group:** Mismo de las VMs.
- [ ] **Nombre:** `ALB-TaskFlow-Azure`.
- [ ] **Región:** Misma región de las VMs.
- [ ] **Type:** **Public** (Público).
- [ ] **SKU:** **Standard**.
- [ ] **Tier:** Regional.

### 3.2. Configurar Frontend IP
- [ ] Pestaña **Frontend IP configuration** -> **+ Add a frontend IP configuration**.
- [ ] Nombre: `Frontend-IP-TaskFlow`.
- [ ] IP type: **IP address** -> Crear nueva IP Pública (ej. `pip-alb-taskflow`).

### 3.3. Configurar Backend Pool
- [ ] Pestaña **Backend pools** -> **+ Add a backend pool**.
- [ ] Nombre: `BackendPool-TaskFlow`.
- [ ] Virtual network: Seleccionar tu VNet.
- [ ] Backend Pool Configuration: **NIC** o **IP Address**.
- [ ] Agregar las 2 VMs (`VM-Node` y `VM-Python`).

### 3.4. Configurar Inbound Rules (Health Probe & Load Balancing Rule)
- [ ] **Health Probe (Sonda de estado):**
  - Nombre: `HealthCheckProbe`.
  - Protocolo: **HTTP**.
  - Puerto: `80` (si usas reverse proxy/Nginx en la VM) o puerto de prueba.
  - Ruta (Path): `/health`.
  - Intervalo: `5` segundos.
  - Umbral de estado incorrecto: `2`.
- [ ] **Load Balancing Rule (Regla de balanceo):**
  - Nombre: `Rule-HTTP-Balance`.
  - Frontend IP: `Frontend-IP-TaskFlow`.
  - Protocolo: `TCP`.
  - Port (Frontend): `80`.
  - Backend port: `80` (o puerto correspondiente).
  - Backend pool: `BackendPool-TaskFlow`.
  - Health probe: `HealthCheckProbe`.
  - Session persistence: **None** (para que distribuya las peticiones de forma alternada).

### 3.5. Verificación de Tolerancia a Fallos
- [ ] Realizar múltiples peticiones a la IP Pública del Load Balancer (`http://<IP_PUBLICA_ALB>/health`).
- [ ] Verificar que responda alternadamente `node` y `python`.
- [ ] **Prueba de fallo:** Apagar la VM de Node.js en Azure.
- [ ] Volver a consultar `http://<IP_PUBLICA_ALB>/health` y comprobar que la aplicación sigue funcionando (respondiendo desde Python).

---

## 🔹 Fase 4: Serverless (Azure Functions + API Management) `[12 pts]`

Se deben crear 2 funciones serverless para la carga de archivos hacia Azure Blob Storage:

### 4.1. Crear Azure Function App
- [ ] Buscar **Function App** -> **+ Create**.
- [ ] **Hosting:** Consumption (Serverless).
- [ ] **Runtime stack:** Node.js (v20) o Python (3.11).
- [ ] **Storage Account:** Seleccionar la cuenta de almacenamiento creada en la Fase 1.

### 4.2. Implementar Función 1: Carga de Imágenes
- [ ] Trigger: **HTTP trigger** (Authorization level: `Anonymous` o `Function`).
- [ ] Lógica: Recibe el archivo de imagen (multipart o Base64), lo almacena en el contenedor `practica2semi1b1s2026archivosg12` y retorna la URL pública del objeto.

### 4.3. Implementar Función 2: Carga de Documentos de Texto
- [ ] Trigger: **HTTP trigger**.
- [ ] Lógica: Recibe un documento de texto (.txt, .pdf, .docx o string de texto), lo almacena en el contenedor `practica2semi1b1s2026archivosg12` y retorna su URL.

### 4.4. Configurar Azure API Management (APIM)
- [ ] Buscar **API Management services** -> **+ Create** (usar SKU **Consumption** para despliegue rápido y económico).
- [ ] En la sección **APIs** -> Seleccionar **Function App**.
- [ ] Importar las 2 Azure Functions.
- [ ] Definir las rutas públicas (ej. `/upload-image` y `/upload-text`).
- [ ] Habilitar CORS en APIM para permitir peticiones desde el Frontend de Blob Storage.

---

## 🔹 Fase 5: Evidencias y Documentación para el Manual Técnico `[5 pts]`

Tomar capturas de pantalla claras de cada recurso en Azure:
- [ ] **1. Storage Account & Blobs:** Captura de los contenedores (`practica2semi1b1s2026archivosg12` y `$web` / `practica2semi1b1s2026paginawebg12`) con su nivel de acceso.
- [ ] **2. Virtual Machines:** Captura del listado de las 2 VMs en ejecución y su configuración de Red/NSG.
- [ ] **3. Azure Load Balancer:**
  - Captura del Frontend IP.
  - Captura del Backend Pool con las 2 VMs asociadas.
  - Captura de la Health Probe y la Regla de Balanceo de Carga.
  - Captura de la prueba de tolerancia a fallos (apagando una VM).
- [ ] **4. Azure Functions & API Management:** Captura de las funciones desplegadas y su publicación en APIM.
- [ ] **5. Conclusiones:** Redacción de la sección comparativa de diferencias, ventajas y complejidades percibidas entre **Microsoft Azure** y **Amazon Web Services**.

---

*(Puedes editar este archivo y colocar `[X]` en cada ítem conforme avances en tu implementación).*
