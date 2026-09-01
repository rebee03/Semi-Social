# CloudCinema - Manual Técnico 

Este repositorio contiene la implementación del proyecto **CloudCinema** de la Práctica 1 para el curso de SEMI1-G12.

---

## 1. Datos de los Estudiantes (Grupo 12)

| Carné     | Nombre Completo               | Rol / Integrante                                |
| --------- | ----------------------------- | ----------------------------------------------- |
| 202200341 | Rebeca Ayline Torres Del Cid  | Integrante 1 (Infraestructura S3/RDS)           |
| 202112109 | Carlos David De León Barrios  | Integrante 2 (Servidores y Backend Node/Python) |
| 202201432 | Jacklyn Akasha Cifuentes Ruiz | Integrante 3 (Registro/Login Frontend)          |
| 202109705 | Juan Pablo Samayoa Ruiz       | Integrante 4 (Catálogo y Playlist Frontend)     |
| 201902234 | Mathus Joaquin Tumax Sales    | Integrante 5 (Balanceador y Despliegue S3)      |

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

> **[Espacio para Imagen: Inserte aquí el diagrama de la arquitectura del sistema si tiene una versión gráfica]**
> `![Diagrama de Arquitectura](ruta/a/tu/imagen_arquitectura.png)`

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

> **[Espacio para Imagen: Inserte aquí el diagrama de la base de datos (exportado desde MySQL Workbench, DBeaver, etc.)]**
> `![Diagrama de Base de Datos](ruta/a/tu/imagen_bd.png)`

---

## 4. Gestión de Accesos (IAM) y Políticas

Para garantizar el principio de menor privilegio, se definieron políticas IAM específicas para que los distintos servicios interactúen entre sí de manera segura.

### A. Política para el Acceso a S3 (Bucket de Imágenes)

Esta política permite a los servidores backend subir archivos (`PutObject`) al bucket de imágenes:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowBackendUpload",
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:PutObjectAcl"],
      "Resource": "arn:aws:s3:::practica1-images-g12/*"
    }
  ]
}
```

> **[Espacio para Imagen: Inserte aquí captura de pantalla de la consola IAM mostrando los roles y usuarios creados]**
> `![Consola IAM](ruta/a/tu/imagen_iam.png)`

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

## 5. Creación y Configuración de Servicios AWS

### 5.1 Amazon S3 (Buckets de Web e Imágenes)

Se crearon dos buckets en S3. Uno para alojar el sitio web (Frontend) y otro para almacenar las imágenes (fotos de perfil y películas).

- **Creación de Bucket S3 (Imágenes):**
  - Desactivar "Bloquear todo el acceso público"
  - Habilitar ACLs y configurar política de bucket (mostrada en la sección 4B).
  - Configurar CORS para permitir peticiones desde el cliente web.

![Buckets](/Practica_1/images/Buckeys.png)

> ![ImagenesSubidas](/Practica_1/images/ArchivosCargados.jpeg)

### 5.2 Amazon EC2 (Servidores Node.js y Python)

Se aprovisionaron dos instancias EC2 utilizando Amazon Linux 2 / Ubuntu.

- **Configuración:**
  - Instancias de tipo `t2.micro` (Capa gratuita).
  - Security Groups configurados para permitir tráfico HTTP (puertos 3000 y 5000), SSH (puerto 22).
  - Archivo `.pem` generado para conexión segura vía SSH.

![Instancias](/Practica_1/images/EC2.png)

### 5.3 Amazon RDS (Base de Datos PostgreSQL)

Se configuró una instancia RDS de PostgreSQL para centralizar la información.

- **Configuración:**
  - Instancia `db.t3.micro` de PostgreSQL.
  - Habilitar la opción de "Acceso público" para poder conectarse temporalmente desde entornos locales (o configurada en la misma VPC de las EC2).
  - Security Group de la base de datos permite tráfico TCP en el puerto 5432 desde los Security Groups de las EC2.

---

## 6. Guía de Configuración de los Backends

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

- **Desarrollo (Recarga automática)**:
  ```bash
  cd backend_node
  npm install
  npm run dev
  ```

### Ejecutar Backend Python

```bash
cd backend_python
# Activar entorno virtual
venv\Scripts\activate  # En Windows
# Instalar dependencias
pip install -r requirements.txt
python app.py
```

### Ejecución usando Docker (Opcional - Recomendado para EC2)

Ambos servidores cuentan con sus respectivos `Dockerfile` optimizados:

- **Node.js (TypeScript)**:

  ```bash
  docker build -t cloudcinema-node .
  docker run -d -p 3000:3000 --env-file .env --name cloudcinema-node-app cloudcinema-node
  ```

- **Python (Flask)**:
  ```bash
  docker build -t cloudcinema-python .
  docker run -d -p 5000:5000 --env-file .env --name cloudcinema-python-app cloudcinema-python
  ```

---

## 7. Interfaz Gráfica de Usuario (Frontend)

El frontend ha sido diseñado de manera intuitiva. A continuación, se detallan las pantallas principales y se reserva el espacio para sus evidencias.

### A. Pantalla de Login y Registro

Pantalla principal donde los usuarios pueden iniciar sesión o registrarse con su foto de perfil, la cual se subirá directamente a S3 a través del backend.

![Login](/Practica_1/images/Login.png)

### B. Catálogo de Películas

Vista donde se lista el contenido disponible en la plataforma. Consumo principal desde las APIs y la base de datos RDS.

![Catalogo](/Practica_1/images/Catalogo.jpeg)

### C. Listas de Reproducción y Funcionalidades

Interacciones internas como añadir películas a listas o ver detalles.

<!-- > `![Playlist Frontend](ruta/a/tu/playlist_frontend.png)` -->

### Fragmento de Código: Petición Frontend al ALB

```javascript
// Ejemplo de llamada desde el frontend hacia el Load Balancer
async function fetchMovies() {
  const response = await fetch(
    "http://tu-load-balancer.us-east-1.elb.amazonaws.com/api/movies",
  );
  const data = await response.json();
  console.log("Películas cargadas:", data);
}
```

---

## 8. Evidencias de Funcionamiento

<!-- > **[Espacio para Imagen: Inserte capturas de postman o del network del browser demostrando la interacción correcta Frontend-Backend-DB-S3]**
> `![Pruebas de Funcionamiento](ruta/a/tu/pruebas_funcionamiento.png)` -->
