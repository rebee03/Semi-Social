# CloudCinema - Manual Técnico (Fase 2 & DB)

Este repositorio contiene la implementación del proyecto **CloudCinema** de la Práctica 1.

---

## 1. Datos de los Estudiantes
| Carné | Nombre Completo | Rol / Integrante |
| --- | --- | --- |
| *[Carné]* | *[Nombre Integrante 1]* | Integrante 1 (Infraestructura S3/RDS) |
| **[Tu Carné]** | **[Tu Nombre]** | **Integrante 2 (Servidores y Backend Node/Python)** |
| *[Carné]* | *[Nombre Integrante 3]* | Integrante 3 (Registro/Login Frontend) |
| *[Carné]* | *[Nombre Integrante 4]* | Integrante 4 (Catálogo y Playlist Frontend) |
| *[Carné]* | *[Nombre Integrante 5]* | Integrante 5 (Balanceador y Despliegue S3) |

---

## 2. Descripción de la Arquitectura

La arquitectura de la aplicación está diseñada en la nube de **Amazon Web Services (AWS)** con el objetivo de garantizar alta disponibilidad, tolerancia a fallos y balanceo de carga de peticiones HTTP:

```mermaid
graph TD
    Client[Cliente / App Web Pública S3] -->|HTTP Request| ALB[Application Load Balancer]
    ALB -->|Tránsito Equitativo| EC2Node[Servidor EC2 Node.js]
    ALB -->|Tránsito Equitativo| EC2Python[Servidor EC2 Python]
    EC2Node -->|Acceso a Datos| RDS[(Base de Datos RDS PostgreSQL)]
    EC2Node -->|Subida de Fotos| S3Bucket[Bucket S3: Imágenes]
    EC2Python -->|Acceso a Datos| RDS
    EC2Python -->|Subida de Fotos| S3Bucket
```

### Componentes de la Arquitectura:
- **Frontend Estático (S3)**: Alojado en un Bucket de S3 configurado como sitio web estático (`Practica1-Web-G12`).
- **Balanceador de Carga (ALB)**: Distribuye el tráfico equitativamente entre las dos instancias de backend.
- **Servidor Backend 1 (Node.js)**: API REST construida con Express y el SDK oficial `@aws-sdk/client-s3`.
- **Servidor Backend 2 (Python)**: API REST espejo construida con Flask y el SDK oficial `boto3`.
- **Almacenamiento de Imágenes (S3)**: Bucket `Practica1-Images-G12` para guardar fotos de perfil (`Fotos_Perfil/`) y pósters (`Fotos_Peliculas/`).
- **Base de Datos Relacional (RDS - PostgreSQL)**: Instancia de base de datos compartida que almacena los registros de usuarios, catálogo de películas y listas de reproducción.

---

## 3. Diagrama de la Base de Datos (E-R)

A continuación se muestra el diagrama Entidad-Relación de la base de datos de PostgreSQL:

```mermaid
erDiagram
    USERS {
        bigint id PK
        varchar email UK
        varchar name
        char32 password_md5
        text profile_photo_url
        timestamptz created_at
        timestamptz updated_at
    }
    MOVIES {
        bigint id PK
        varchar title
        varchar director
        int release_year
        text poster_url
        text content_url
        varchar status
        timestamptz created_at
    }
    PLAYLIST {
        bigint user_id PK
        bigint movie_id PK
        timestamptz added_at
    }
    USERS ||--o{ PLAYLIST : "gestiona"
    MOVIES ||--o{ PLAYLIST : "incluye"
```

---

## 4. Gestión de Accesos (IAM) y Políticas

Para garantizar el principio de menor privilegio, se definieron políticas IAM específicas:

### A. Política para el Acceso a S3 (Bucket de Imágenes)
Esta política permite a los servidores backend subir archivos (`PutObject`) al bucket de imágenes:

```json
{
    "Version": "2012-10-17",
    "Statement": [
        {
            "Sid": "AllowBackendUpload",
            "Effect": "Allow",
            "Action": [
                "s3:PutObject",
                "s3:PutObjectAcl"
            ],
            "Resource": "arn:aws:s3:::practica1-images-g12/*"
        }
    ]
}
```

### B. Política Pública de Lectura para el Bucket S3
Configurada en la pestaña de permisos del bucket S3 para permitir visualizar las imágenes públicamente:

```json
{
    "Version": "2012-10-17",
    "Statement": [
        {
            "Sid": "PublicReadGetObject",
            "Effect": "Allow",
            "Principal": "*",
            "Action": "s3:GetObject",
            "Resource": "arn:aws:s3:::practica1-images-g12/*"
        }
    ]
}
```

---

## 5. Guía de Configuración de los Backends

### Requisitos Previos
1. Node.js (v18+) y npm instalados.
2. Python (v3.9+) y pip instalados.
3. Base de datos PostgreSQL inicializada mediante el archivo `database/schema.sql`.

### Configuración de Variables de Entorno (.env)
Crea un archivo `.env` en cada una de las carpetas de backend (`backend_node/` y `backend_python/`) basándote en los archivos `.env.example`:

```env
PORT=3000
DB_HOST=your-rds-endpoint.amazonaws.com
DB_USER=cc_app
DB_PASSWORD=cc-app!
DB_NAME=cloudcinema
DB_PORT=5432

AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your_access_key_id
AWS_SECRET_ACCESS_KEY=your_secret_access_key
AWS_BUCKET_NAME=practica1-images-g12
```

### Ejecutar Backend Node.js (TypeScript)
* **Desarrollo (Recarga automática)**:
  ```bash
  cd backend_node
  npm install
  npm run dev
  ```
* **Producción (Compilado)**:
  ```bash
  cd backend_node
  npm install
  npm run build
  npm start
  ```

### Ejecutar Backend Python
```bash
cd backend_python
# Activar entorno virtual
venv\Scripts\activate  # En Windows
source venv/bin/activate  # En Linux/macOS
# Instalar dependencias
pip install -r requirements.txt
python app.py
```

### Ejecución usando Docker (Opcional - Recomendado para EC2)
Ambos servidores cuentan con sus respectivos `Dockerfile` optimizados:

* **Node.js (TypeScript)**:
  ```bash
  cd backend_node
  # Construir imagen
  docker build -t cloudcinema-node .
  # Correr contenedor (lee las variables de tu archivo .env automáticamente)
  docker run -d -p 3000:3000 --env-file .env --name cloudcinema-node-app cloudcinema-node
  ```

* **Python (Flask)**:
  ```bash
  cd backend_python
  # Construir imagen
  docker build -t cloudcinema-python .
  # Correr contenedor
  docker run -d -p 5000:5000 --env-file .env --name cloudcinema-python-app cloudcinema-python
  ```

---

## 6. Evidencias y Capturas de Pantalla
*(Por favor, inserta aquí las capturas de pantalla de AWS una vez desplegados los servicios)*
- **Buckets de S3**: `[Captura de pantalla de los Buckets en la consola S3]`
- **Instancias EC2**: `[Captura de pantalla de las instancias Node.js y Python en ejecución]`
- **RDS (Base de Datos)**: `[Captura de pantalla del estado activo del RDS en la consola]`
- **Aplicación Web**: `[Captura de pantalla de la aplicación web en funcionamiento]`
