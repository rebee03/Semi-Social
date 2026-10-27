# Manual Técnico - Proyecto: Semi-Social

**Universidad de San Carlos de Guatemala**  
**Facultad de Ingeniería**  
**Escuela de Ciencias y Sistemas**  
**Curso:** Seminario de Sistemas 1 - Sección B  
**Catedrático / Auxiliares:** elder1095, CarlosJezeh777, marckomatic  
**Semestre:** Segundo Semestre 2026

---

## 1. Datos de los Estudiantes

|     Carné     | Nombre Completo               | Rol en el Proyecto                                                                             |
| :-----------: | :---------------------------- | :--------------------------------------------------------------------------------------------- |
| **201902234** | Mathus Joaquin Tumax Sales    | **Integrante 1:** DevOps / Infraestructura Cloud (EC2, ALB, VPC, RDS)                          |
| **202109705** | Juan Pablo Samayoa Ruiz       | **Integrante 2:** Backend Core & WebSockets (Node.js/Express, RDS, Chat Realtime)              |
| **202112109** | Carlos David de León Barrios  | **Integrante 3:** Serverless & Servicios IA (Lambda, API Gateway, Rekognition, Translate, Lex) |
| **202200341** | Rebeca Ayline Torres Del Cid  | **Integrante 4:** Seguridad e Identidad (IAM, Cognito, Biometría Facial, JWT/Tokens)           |
| **202201432** | Jacklyn Akasha Cifuentes Ruiz | **Integrante 5:** Frontend & Experiencia de Usuario (React, Vite, Consumo API, WebRTC/Webcam)  |

- **Grupo:** 12
- **Nombre de la Aplicación:** Semi-Social
- **Repositorio Oficial:** `SEMINARIO1_B_2S2026_G12`

---

## 2. Resumen Ejecutivo y Objetivos

### 2.1. Resumen Ejecutivo

**Semi-Social** es una plataforma web inspirada en redes sociales modernas, diseñada con base en una arquitectura orientada a servicios altamente disponible, escalable y tolerante a fallos, desplegada íntegramente en la nube de **Amazon Web Services (AWS)**.

La plataforma permite a los usuarios registrarse mediante verificación electrónica, iniciar sesión con credenciales convencionales o mediante reconocimiento biométrico facial, publicar imágenes con etiquetado automático asistido por Inteligencia Artificial, comentar publicaciones, traducir contenidos en tiempo real a múltiples idiomas, interactuar mediante un chat bidireccional instantáneo y consultar dudas académicas a través de un chatbot conversacional inteligente integrado con información de la Facultad de Ingeniería.

### 2.2. Objetivos SMART

- **Específico:** Desarrollar y desplegar una red social completa en AWS integrando más de 10 servicios administrados (IAM, EC2, S3, RDS, ELB, Lambda, API Gateway, Cognito, Rekognition, Translate y Lex).
- **Medible:** Cumplir con el 100% de la funcionalidad de la rúbrica evaluadora, demostrando tolerancia a fallos ante la baja de nodos y cero dependencias de servicios locales.
- **Alcanzable:** Emplear tecnologías estándar como Node.js 22, TypeScript, PostgreSQL, React 19, Vite, TailwindCSS y los SDKs oficiales de AWS (`@aws-sdk/client-*`).
- **Realista:** Adoptar las mejores prácticas de la industria en cuanto a desacoplamiento de microservicios, seguridad por menor privilegio, almacenamiento estático y computación distribuida.
- **A Tiempo:** Ejecución y entrega dentro de los hitos definidos para la evaluación del curso.

---

## 3. Descripción de la Arquitectura de Servicios

La arquitectura de **Semi-Social** sigue un patrón distribuido y multi-capa enfocado en alta disponibilidad, separación de responsabilidades y tolerancia a fallos:

```mermaid
flowchart TD
    subgraph Client["Cliente / Navegador"]
        User["Usuario Web / Móvil"]
        Webcam["Cámara Web / Biometría"]
    end

    subgraph CDN_Storage["Capa de Almacenamiento Estático y Archivos (S3)"]
        S3_Web["S3 Bucket: Proyecto-Web-G12\n(Hosting Web Estático)"]
        S3_Images["S3 Bucket: semi1proyecto-g12\n/Fotos_Perfil/\n/Fotos_Publicadas/"]
    end

    subgraph Security_Identity["Seguridad e Identidad"]
        IAM["AWS IAM\n(Roles y Políticas Granulares)"]
        Cognito["Amazon Cognito User Pool\n(Registro, Login y OTP Correo)"]
    end

    subgraph Ingress_LoadBalancing["Balanceo de Carga y Red (VPC)"]
        ALB["Application Load Balancer (ALB)\n(DNS Público, HTTP Port 80, Health Check /health)"]
    end

    subgraph Compute_Cluster["Capa de Cómputo (EC2 Clones)"]
        EC2_1["Instancia EC2 No. 1 (Ubuntu)\nNode.js / Express / WebSockets"]
        EC2_2["Instancia EC2 No. 2 (Ubuntu)\nNode.js / Express / WebSockets"]
    end

    subgraph Serverless_Pipeline["Procesamiento Serverless (Uploads)"]
        APIGW["Amazon API Gateway\nPOST /upload (Base64)"]
        Lambda["AWS Lambda Function\nProcesamiento & Upload S3"]
    end

    subgraph Database["Capa de Datos Persistente"]
        RDS[("Amazon RDS (PostgreSQL)\nEsquema Relacional + Contraseñas MD5\nLISTEN / NOTIFY (Sincronización Chat)")]
    end

    subgraph AI_Services["Servicios Inteligentes (AWS AI/ML)"]
        Rekognition["Amazon Rekognition\n- CompareFaces (Login Facial)\n- DetectLabels (Filtros de Publicaciones)"]
        Translate["Amazon Translate\n(Traducción en: es, en, fr, pt)"]
        Lex["Amazon Lex (Chatbot)\n(Consultas Facultad de Ingeniería)"]
    end

    %% Relaciones
    User -->|Carga de Frontend HTML/JS| S3_Web
    User -->|API Requests & WebSockets| ALB
    Webcam -->|Captura de Rostro| User

    ALB -->|Round Robin / Health Probes| EC2_1
    ALB -->|Round Robin / Health Probes| EC2_2

    EC2_1 <-->|Transacciones SQL & LISTEN/NOTIFY| RDS
    EC2_2 <-->|Transacciones SQL & LISTEN/NOTIFY| RDS

    User -->|Carga directa de imágenes base64| APIGW
    APIGW -->|Trigger| Lambda
    Lambda -->|Almacena objetos| S3_Images

    EC2_1 -.->|Validación JWT / Sincronización| Cognito
    EC2_2 -.->|Validación JWT / Sincronización| Cognito

    EC2_1 -->|Comparación Facial / Etiquetas| Rekognition
    EC2_2 -->|Comparación Facial / Etiquetas| Rekognition

    EC2_1 -->|Traducción de Post / Comentarios| Translate
    EC2_2 -->|Traducción de Post / Comentarios| Translate

    EC2_1 -->|Consultas Bot Lex| Lex
    EC2_2 -->|Consultas Bot Lex| Lex

    EC2_1 -.->|Lectura de fotos| S3_Images
    EC2_2 -.->|Lectura de fotos| S3_Images
```

### Componentes de la Arquitectura:

1. **Alojamiento Web Estático (Amazon S3):**
   - **Bucket:** `Proyecto-Web-G12` configurado como _Static Website Hosting_.
   - Despliega la aplicación Frontend compilada en React con Vite. Provee acceso público directo y redirige las rutas al documento índice (`index.html`).

2. **Almacenamiento Multimedia (Amazon S3):**
   - **Bucket:** `semi1proyecto-g12` estructurado internamente con los directorios:
     - `Fotos_Perfil/`: Fotografías de los usuarios utilizadas para sus perfiles y para el reconocimiento facial.
     - `Fotos_Publicadas/`: Fotografías adjuntas en las publicaciones de la red social.
   - Cuenta con políticas de lectura pública para que el navegador descargue y visualice las imágenes de forma instantánea.

3. **Capa de Entrada y Balanceo (Application Load Balancer - ALB):**
   - Recibe todo el tráfico HTTP proveniente del frontend a través de su DNS público en el puerto 80.
   - Utiliza un **Target Group** con sondeo de salud recurrente (`Health Check` a la ruta `GET /health` cada 5 segundos).
   - Distribuye equitativamente las peticiones hacia las dos instancias EC2 sin persistencia de sesión forzada (_sticky sessions_ desactivadas), garantizando tolerancia a fallos: si una instancia se detiene o falla, el ALB conmuta inmediatamente el 100% de la carga a la instancia superviviente.

4. **Clúster de Cómputo (Amazon EC2):**
   - Dos máquinas virtuales idénticas (_clones redundantes_) con sistema operativo Ubuntu Server (tamaño `t2.micro` o `t3.micro`).
   - Ejecutan el servidor backend construido sobre Node.js 22, Express y TypeScript, administrado por el gestor de procesos en segundo plano **PM2**.
   - Ambas exponen exactamente los mismos endpoints REST y el servicio de WebSockets en el puerto configurado.

5. **Chat en Tiempo Real Multi-Servidor (WebSockets + PostgreSQL LISTEN/NOTIFY):**
   - Para solventar el reto de tener usuarios conectados a distintas instancias EC2 detrás del balanceador de carga, el backend integra el protocolo nativo `ws` combinado con el mecanismo pub/sub de PostgreSQL (`LISTEN semi_social_chat` / `NOTIFY`).
   - Cuando un usuario envía un mensaje por WebSocket a la Instancia A, el mensaje se persiste en RDS y se emite un `pg_notify`. Ambas instancias reciben el evento y despachan el mensaje al amigo correspondiente, sin necesidad de infraestructura adicional externa como clústeres Redis.
   - Como respaldo de tolerancia a fallos, el cliente frontend realiza un refresco por sondeo HTTP periódicamente.

6. **Base de Datos Relacional Gestionada (Amazon RDS):**
   - Motor de base de datos **PostgreSQL** desplegado en Amazon RDS en subredes privadas.
   - Almacena usuarios, perfiles, solicitudes de amistad, amistades consolidadas, publicaciones, etiquetas analizadas, comentarios y mensajes de chat.
   - En estricto apego a los requerimientos de seguridad, las contraseñas de los usuarios se almacenan encriptadas con algoritmo hash **MD5** de 32 caracteres hexadecimales.

7. **Procesamiento de Archivos Serverless (Amazon API Gateway + AWS Lambda):**
   - Endpoint REST expuesto públicamente a través de Amazon API Gateway (`POST /upload`).
   - No requiere token de autenticación para permitir la subida de la fotografía de perfil durante el registro previo de un usuario.
   - La función **AWS Lambda** recibe el payload en Base64, decodifica el búfer binario, asigna un UUID único, ubica el archivo en la carpeta correspondiente (`Fotos_Perfil` o `Fotos_Publicadas`) dentro del bucket `semi1proyecto-g12` y retorna la URL pública del objeto.

8. **Autenticación y Directorio de Usuarios (Amazon Cognito):**
   - User Pool dedicado para gestionar el ciclo de vida de las cuentas, configurado con un App Client público sin secreto de cliente (_client secret_ deshabilitado para permitir el uso en Single Page Applications).
   - Exige como atributos mandatorios: `name` (Nombre completo), `email` (Correo electrónico) y `custom:dpi` (Documento de Identificación).
   - Flujo de verificación automática mediante código OTP (One-Time Password) enviado por correo electrónico tras el registro (`ConfirmSignUp`).
   - Validación criptográfica de tokens JWT (`IdToken`) en el backend mediante la biblioteca oficial `@aws-jwt-verify`.

9. **Inteligencia Artificial y Machine Learning (AWS AI):**
   - **Amazon Rekognition:**
     - `CompareFaces`: Compara en milisegundos la fotografía tomada en vivo por la cámara web del cliente contra la imagen de perfil almacenada en S3, calculando el umbral de similitud biométrica (_Similarity Threshold >= 80%_) para autorizar el inicio de sesión.
     - `DetectLabels`: Analiza automáticamente cada fotografía cargada en un post, identificando objetos, escenas y conceptos para generar etiquetas (_tags_) que alimentan el motor de filtrado del muro.
   - **Amazon Translate:**
     - Traduce bajo demanda la descripción de publicaciones y el cuerpo de comentarios entre español, inglés (`en`), francés (`fr`) y portugués (`pt`).
   - **Amazon Lex:**
     - Chatbot conversacional entrenado con intenciones (_intents_), expresiones de usuario (_utterances_) y respuestas para guiar a los estudiantes en temas de la Facultad de Ingeniería (horarios, ubicaciones, trámites, cursos y preguntas frecuentes).

---

## 4. Gestión de Identidad y Control de Accesos (AWS IAM)

Se implementó una política estricta de seguridad basada en el **Principio de Menor Privilegio (Principle of Least Privilege)** y la **Separación de Responsabilidades**, creando identidades específicas con permisos acotados exclusivamente a las operaciones que cada servicio o componente debe desempeñar.

```mermaid
classDiagram
    class Admin_User {
        +Administración General
        +Aprovisionamiento de Infraestructura
    }
    class EC2_Instance_Profile {
        +rekognition:CompareFaces
        +rekognition:DetectLabels
        +translate:TranslateText
        +lex:RecognizeText
        +s3:GetObject (Bucket Imágenes)
    }
    class Lambda_Execution_Role {
        +logs:CreateLogGroup
        +logs:CreateLogStream
        +logs:PutLogEvents
        +s3:PutObject (semi1proyecto-g12/*)
    }
    class Cognito_Service_Role {
        +cognito-idp:SignUp
        +cognito-idp:InitiateAuth
        +cognito-idp:ConfirmSignUp
        +cognito-idp:AdminUpdateUserAttributes
    }

    Admin_User ..> EC2_Instance_Profile : Asigna
    Admin_User ..> Lambda_Execution_Role : Asigna
    Admin_User ..> Cognito_Service_Role : Configura
```

### 4.1. Roles y Usuarios Implementados

#### 1. Usuario IAM para Gestión de Cómputo (EC2 y Balanceador)

- **Propósito:** Administración de instancias virtuales, grupos de seguridad y reglas de balanceo de carga.
- **Políticas Asociadas:**
  - `AmazonEC2FullAccess` (o política restringida a creación/gestión de instancias y reglas de Security Groups).
  - `ElasticLoadBalancingFullAccess`.

#### 2. Usuario IAM para Almacenamiento (Amazon S3)

- **Propósito:** Creación y configuración de buckets para hosting estático (`Proyecto-Web-G12`) y almacenamiento de medios (`semi1proyecto-g12`).
- **Permisos:** Administración de políticas de bucket, CORS y configuración de sitio web estático.

#### 3. Usuario IAM para Base de Datos (Amazon RDS)

- **Propósito:** Configuración y administración del clúster RDS PostgreSQL.
- **Permisos:** Gestión de subnet groups de base de datos, backups automáticos y reglas de acceso al puerto 5432.

#### 4. Rol de Ejecución para AWS Lambda (`LambdaUploadExecutionRole`)

- **Propósito:** Permite a la función Serverless escribir trazas de ejecución en Amazon CloudWatch y depositar las fotos procesadas en S3.
- **Políticas Asociadas:**
  - `AWSLambdaBasicExecutionRole` (para métricas y logs en CloudWatch).
  - Política inline específica para S3:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowS3UploadsOnly",
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:PutObjectAcl", "s3:GetObject"],
      "Resource": "arn:aws:s3:::semi1proyecto-g12/*"
    }
  ]
}
```

#### 5. Rol / Credenciales de Backend para Servicios Cognitivos (EC2 Backend Role)

- **Propósito:** Permite al servidor Node.js invocar directamente a los servicios administrados de Inteligencia Artificial y Cognito sin quemar claves de acceso estáticas en el código fuente.
- **Políticas Asignadas:**

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "RekognitionAndTranslateAccess",
      "Effect": "Allow",
      "Action": [
        "rekognition:CompareFaces",
        "rekognition:DetectLabels",
        "translate:TranslateText",
        "lex:RecognizeText"
      ],
      "Resource": "*"
    },
    {
      "Sid": "CognitoAdminAccess",
      "Effect": "Allow",
      "Action": [
        "cognito-idp:SignUp",
        "cognito-idp:ConfirmSignUp",
        "cognito-idp:InitiateAuth",
        "cognito-idp:ResendConfirmationCode",
        "cognito-idp:AdminUpdateUserAttributes"
      ],
      "Resource": "arn:aws:cognito-idp:us-east-1:*:userpool/*"
    }
  ]
}
```

---

## 5. Módulos y Funcionalidades de la Red Social

### 5.1. Módulo de Registro y Verificación de Cuentas

1. El usuario completa el formulario con: Nombre Completo, Nombre de Usuario, Correo Electrónico, DPI, Contraseña y Confirmación de Contraseña.
2. La fotografía de perfil es obligatoria: se captura en vivo mediante la cámara web (_WebcamCapture_) o se selecciona un archivo local. La imagen se envía en Base64 al API Gateway (`POST /upload`) y se guarda en `Fotos_Perfil/`.
3. Al enviar el formulario, el backend registra al usuario en el User Pool de Amazon Cognito y envía un código de confirmación por correo electrónico.
4. Paralelamente, se almacena el registro en Amazon RDS con la contraseña encriptada mediante algoritmo MD5.
5. El usuario debe ingresar el código de 6 dígitos en la pantalla de verificación para activar formalmente su cuenta.

### 5.2. Módulo de Inicio de Sesión (Login)

- **Login Convencional:** Autenticación por Nombre de Usuario y Contraseña validada mediante el flujo `USER_PASSWORD_AUTH` de Amazon Cognito y contraste en RDS.
- **Login Facial Biométrico:** El usuario ingresa su nombre de usuario y se toma una foto instantánea con la cámara web. El backend descarga la fotografía de perfil previamente registrada en el bucket S3 y llama a `CompareFaces` de Amazon Rekognition. Si la similitud supera el umbral del 80%, el sistema autoriza el ingreso emitiendo el token de sesión.

### 5.3. Módulo de Página Principal (Feed de Publicaciones)

- Muestra las publicaciones del propio usuario y de sus amigos confirmados, ordenadas cronológicamente de forma descendente.
- Cada publicación incluye la foto del autor, nombre de usuario, fecha formateada, imagen principal, descripción y etiquetas generadas automáticamente.
- **Filtrado por Etiquetas:** Amazon Rekognition analiza las imágenes en `POST /posts` mediante `DetectLabels` y extrae categorías temáticas. El usuario puede filtrar el muro pulsando en cualquier etiqueta generada o utilizando la barra buscadora.
- **Creación de Publicaciones:** Carga obligatoria de imagen a través de Lambda / S3 (`Fotos_Publicadas/`) con descripción opcional.

### 5.4. Sistema de Comentarios y Traducción Dinámica

- Los amigos pueden escribir comentarios en cualquier publicación del feed.
- Tanto las descripciones de las publicaciones como los comentarios disponen del botón interactivo **"Traducir"**, el cual consume Amazon Translate para alternar el texto entre Español, Inglés, Francés y Portugués en tiempo real.

### 5.5. Edición de Perfil

- Permite visualizar y modificar el Nombre Completo, DPI y la Fotografía de Perfil.
- Por motivos de seguridad, la actualización requiere obligatoriamente verificar la contraseña actual del usuario en formato MD5.
- Los cambios se sincronizan atómicamente tanto en la base de datos RDS como en los atributos del User Pool de Cognito.

### 5.6. Módulo de Amigos y Solicitudes

- **Explorar Usuarios:** Lista a todos los usuarios registrados que aún no forman parte del círculo de amigos del usuario autenticado.
- **Flujo de Amistades:** Permite enviar solicitudes de amistad, cancelar solicitudes salientes y visualizar una bandeja con solicitudes entrantes pendientes con la posibilidad de **Aceptar** o **Rechazar**.
- Solo los usuarios con amistad mutua aceptada pueden ver sus publicaciones y chatear entre sí.

### 5.7. Chat en Tiempo Real

- Permite la comunicación instantánea uno a uno entre usuarios que son amigos confirmados.
- Implementado con WebSockets (`ws://<DNS_ALB>/ws?token=...`).
- Emplea eventos `LISTEN/NOTIFY` en PostgreSQL para asegurar que usuarios conectados a distintas instancias EC2 detrás del balanceador de carga reciban sus mensajes en tiempo real.
- Incluye sincronización y carga de historial previo de mensajes ordenados cronológicamente.

### 5.8. Chatbot de la Facultad de Ingeniería (Amazon Lex)

- Integración accesible desde cualquier sección de la aplicación a través de un botón flotante en la interfaz.
- El bot está entrenado para responder preguntas sobre calendarios académicos, trámites estudiantiles, ubicaciones de edificios y horarios de atención de la Facultad de Ingeniería de la USAC.

---

## 6. Guía de Configuración y Despliegue Técnico

### 6.1. Configuración de Base de Datos (Amazon RDS)

1. Crear una instancia de Amazon RDS con motor PostgreSQL versión 15 o superior en subredes asociadas a la VPC.
2. Abrir el puerto `5432` en el Security Group de la base de datos únicamente para la subred o el Security Group de las instancias EC2.
3. Ejecutar las migraciones SQL para inicializar el esquema relacional (`001_initial.sql` y `002_profile_image_url.sql`):

```bash
cd Proyecto/backend
npm install
npm run db:check
npm run db:migrate
```

### 6.2. Despliegue del Backend en Amazon EC2 (Clones No. 1 y No. 2)

1. Conectarse vía SSH a cada una de las dos instancias EC2 Ubuntu:

```bash
ssh -i "semi1-key.pem" ubuntu@<IP_PUBLICA_EC2>
```

2. Instalar el entorno de ejecución Node.js y el gestor PM2:

```bash
sudo apt update && sudo apt upgrade -y
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs git
sudo npm install -g pm2
```

3. Clonar el repositorio y configurar el archivo de variables de entorno `.env`:

```bash
git clone https://github.com/<ORG>/SEMINARIO1_B_2S2026_G12.git
cd SEMINARIO1_B_2S2026_G12/Proyecto/backend
```

4. Contenido del `.env`:

```env
NODE_ENV=production
HOST=0.0.0.0
PORT=3000
CORS_ORIGIN=*
AUTH_TOKEN_PROVIDER=cognito
IDENTITY_PROFILE_PROVIDER=cognito

# Configuración AWS
AWS_REGION=us-east-1
COGNITO_USER_POOL_ID=us-east-1_xxxxxxxxx
COGNITO_CLIENT_ID=xxxxxxxxxxxxxxxxxxxxxxxxxx
S3_BUCKET_NAME=semi1proyecto-g12

# Conexión Amazon RDS
DB_HOST=semi-social-db.xxxxxxxx.us-east-1.rds.amazonaws.com
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=TuPasswordSeguro123#
DB_NAME=postgres
DB_SCHEMA=public
DB_SSL=true
DB_SSL_REJECT_UNAUTHORIZED=false
DB_POOL_MAX=10
```

5. Alternativa de ejecución sin contenedor: compilar el código TypeScript y levantar el proceso con PM2:

```bash
npm install
npm run build
pm2 start dist/server.js --name "semi-social-api"
pm2 save
pm2 startup
```

#### 6.2.1. Despliegue implementado mediante Docker

Para el despliegue final se utiliza la misma imagen pública `matt5040/semi-social-backend:v1.0.0` en las dos instancias EC2. La imagen se construye desde `Proyecto/backend/Dockerfile`, no incorpora el archivo `.env` y expone el puerto interno `3000`.

Cada instancia mantiene su archivo privado `/home/ubuntu/backend.env` con la conexión a RDS, Cognito y Rekognition. Las variables `NODE_ENV=production`, `HOST=0.0.0.0`, `REKOGNITION_REGION=us-east-2` y `PROFILE_IMAGE_BUCKET=semi1proyecto-g12-2s2026` son obligatorias. El mismo `JWT_SECRET` se configura en ambas instancias para que un token facial emitido por una sea válido en la otra.

```bash
sudo docker pull docker.io/matt5040/semi-social-backend:v1.0.0
sudo docker run -d \
  --name semi-social-backend \
  --restart unless-stopped \
  --env-file /home/ubuntu/backend.env \
  -p 80:3000 \
  docker.io/matt5040/semi-social-backend:v1.0.0
```

El contenedor responde en `GET /health` y valida también la conexión a RDS. Ambas EC2 se registraron en el Target Group `TG-SemiSocial-G2` del ALB, que recibe tráfico HTTP en el puerto `80` y utiliza la sonda `GET /health`.

El Instance Profile `Policy-EC2-CognitoAdmin` concede las operaciones administrativas de Cognito, `rekognition:CompareFaces` y lectura de `Fotos_Perfil/*` en S3; por ello no se almacenan access keys dentro de la imagen ni en el archivo de entorno.

### 6.3. Configuración del Application Load Balancer (ALB)

1. Crear un Application Load Balancer público en las zonas de disponibilidad de la VPC.
2. Definir un **Target Group** tipo instancia con protocolo HTTP y puerto `3000` (o `80` si se mapea).
3. Configurar la sonda de salud (_Health Check_):
   - Protocolo: `HTTP`
   - Ruta: `/health`
   - Intervalo: `5 segundos`
   - Umbral de estado correcto: `2`, incorrecto: `2`
4. Registrar ambas instancias EC2 (`EC2 No. 1` y `EC2 No. 2`) dentro del Target Group.
5. Crear un Listener en el puerto `80` que redirija el tráfico entrante al Target Group configurado.

### 6.4. Despliegue del Frontend en Amazon S3

1. Configurar las variables de producción en `Proyecto/frontend/.env.production` (Vite las usa solo al ejecutar `npm run build`):

```env
VITE_USE_MOCK=false
VITE_API_URL=http://<DNS_DEL_ALB>
VITE_WS_URL=ws://<DNS_DEL_ALB>/ws
VITE_UPLOAD_URL=https://<API_ID>.execute-api.us-east-2.amazonaws.com/default/procesar-imagenes-s3
VITE_TRANSLATE_URL=https://<API_ID>.execute-api.us-east-2.amazonaws.com/default/traducir-publicacion
VITE_BOT_URL=https://<API_ID>.execute-api.us-east-1.amazonaws.com/default/conectar-bot-lex
```

2. Compilar los archivos estáticos de la aplicación React:

```bash
cd Proyecto/frontend
npm install
npm run build
```

3. Subir el contenido de la carpeta `dist/` al bucket `proyecto-web-g12`:

```bash
aws s3 sync dist/ s3://proyecto-web-g12 --delete
```

4. Verificar que _Static Website Hosting_ esté activado con `index.html` como documento de índice y de error, y que el bucket tenga una política de lectura pública (`s3:GetObject`).

5. URL pública del sitio: `http://proyecto-web-g12.s3-website.us-east-2.amazonaws.com`

> **Nota sobre los nombres de los buckets:** Amazon S3 no permite mayúsculas en los nombres de bucket y los nombres deben ser únicos a nivel global. Por ello se utilizaron `proyecto-web-g12` (sitio web) y `semi1proyecto-g12-2s2026` (imágenes) en lugar de los nombres sugeridos en el enunciado.

#### 6.4.1. Integraciones directas mediante API Gateway

El frontend consume las integraciones de IA directamente, sin pasar por las EC2. La carga de imágenes devuelve la URL pública y las etiquetas de Rekognition; el frontend envía dichas etiquetas en `POST /posts` y el backend las persiste en RDS. Translate y Lex también se invocan desde el navegador mediante sus API Gateway públicos.

```text
Carga y etiquetas: https://f65j9xa4s5.execute-api.us-east-2.amazonaws.com/default/procesar-imagenes-s3
Translate:          https://egkqytnrkg.execute-api.us-east-2.amazonaws.com/default/traducir-publicacion
Chatbot Lex:        https://g4u2nnzig8.execute-api.us-east-1.amazonaws.com/default/conectar-bot-lex
```

### 6.5. Limitación conocida: HTTP y acceso a la cámara

El endpoint de sitio web estático de Amazon S3 solo admite **HTTP**. Los navegadores únicamente permiten el acceso a la cámara (`getUserMedia`) en orígenes seguros (**HTTPS** o `localhost`), por lo que en el sitio publicado la captura por cámara web no está disponible de forma predeterminada. El registro y el inicio de sesión facial siguen funcionando mediante la carga de una fotografía desde el equipo.

Para la demostración, se habilitó el origen del sitio como seguro en el navegador:

1. Abrir `chrome://flags/#unsafely-treat-insecure-origin-as-secure` (en Edge: `edge://flags/#unsafely-treat-insecure-origin-as-secure`).
2. Agregar `http://proyecto-web-g12.s3-website.us-east-2.amazonaws.com` en **Insecure origins treated as secure**.
3. Seleccionar **Enabled** y reiniciar el navegador.

En un entorno de producción, esta limitación se resolvería sirviendo el sitio y el backend por HTTPS, mediante Amazon CloudFront o un certificado de AWS Certificate Manager asociado al Application Load Balancer con un dominio propio.

---

## 7. Evidencias y Capturas de Pantalla de los Recursos AWS

![S3 Buckets](./img/s3_buckets.png)

---

### 7.1. Buckets de Amazon S3


#### Bucket de Almacenamiento Multimedia (`semi1proyecto-g12`)

![contenido s3](./img/s3_contenido.png)


---

### 7.2. Instancias Amazon EC2

#### Listado de Instancias EC2 en Ejecución

![EC2](./img/EC2_INSTANCES.png)

---

### 7.3. Base de Datos Amazon RDS

#### Instancia RDS PostgreSQL en Ejecución

![RDS](./img/DATABASE.png)

---

### 7.4. Application Load Balancer (ALB) y Comprobación de Salud

#### Configuración del Balanceador de Carga y Target Groups

![loadBalancer](./img/loadbalancer.png)

---

#### Target Group y Health Check Exitoso

![target](./img/targetGroup.png)

---

### 7.5. Amazon API Gateway y Funciones AWS Lambda

#### Configuración del Endpoint en API Gateway

![API](./img/APIGateway.png)

---

#### Función AWS Lambda de Procesamiento y Carga de Imágenes

![lambda](./img/lamda.png)

---

### 7.6. User Pool de Amazon Cognito

#### Configuración del User Pool y Atributos Obligatorios

## ![Cognito](./img/userPools.png)

---

### 7.7. Amazon Rekognition

#### Pruebas de Detección de Etiquetas (`DetectLabels`)

## ![Rekognition](./img/Rekognition.png)

---

### 7.8. Amazon Translate

#### Traducción Dinámica de Publicaciones y Comentarios

---

### 7.9. Amazon Lex (Chatbot de la Facultad de Ingeniería)

#### Configuración de Intenciones, Expresiones y Respuestas en Lex

![lex](./img/lex.png)

---

### 7.10. Grupos de Seguridad (Security Groups) y Políticas IAM

#### Configuración de Security Groups

## ![Security Groups en AWS](./img/securitygroups.png)

#### Usuarios y Políticas en IAM

![Security Groups en AWS](./img/IAM.png)

---

### 7.11. Aplicación Web Funcionando (Semi-Social)

#### Pantalla de Registro con Captura de Foto por Webcam y Verificación OTP

_Captura del formulario de registro y la ventana de confirmación del código enviado al correo._

![Pantalla de Registro y Verificación de Correo](./img/verificacion1.jpeg)
![Pantalla de Registro y Verificación de Correo](./img/verificacion2.jpeg)

---

#### Inicio de Sesión Facial (Biometría en Vivo)

_Captura del componente de cámara web reconociendo el rostro del usuario para iniciar sesión._

![Login Facial con Webcam](./img/facial.jpeg)

---

#### Muro Principal con Filtros por Etiquetas de Rekognition

_Captura del feed mostrando publicaciones de amigos, las etiquetas obtenidas por Rekognition y la barra de búsqueda temática._

![Muro de Publicaciones y Filtro por Etiquetas](./img/feed.jpeg)

---

#### Comentarios con Traducción en Tiempo Real

_Captura de una publicación con comentarios traducidos a otro idioma mediante el botón interactivo._

![Comentarios y Traducción en la Web](./img/traduccion.jpeg)

---

#### Chat en Tiempo Real y Lista de Amigos

_Captura de dos ventanas de navegador con usuarios amigos conversando instantáneamente por medio del chat._

![Chatbot de la Facultad en la Web](./img/chatbot.jpeg)

---

## 8. Conclusiones y Buenas Prácticas

1. **Desacoplamiento y Alta Disponibilidad:** La distribución del backend entre dos instancias EC2 respaldadas por un Application Load Balancer permitió validar la tolerancia a fallos en tiempo real: ante la caída intencional de un nodo, el balanceador conmutó la totalidad del tráfico sin pérdida de conectividad para el usuario final.
2. **Sincronización Eficiente en Arquitecturas Distribuidas:** El uso conjunto de WebSockets con el mecanismo `LISTEN/NOTIFY` de PostgreSQL demostró ser una solución ingeniosa y costo-eficiente para sincronizar eventos en tiempo real entre múltiples servidores de cómputo, evitando incurrir en la complejidad y costos asociados a clústeres adicionales de caché como Redis.
3. **Seguridad y Cifrado:** El uso del principio de menor privilegio en IAM, el aislamiento de la base de datos RDS dentro de subredes privadas, la validación estricta de tokens criptográficos mediante Cognito y el almacenamiento de contraseñas protegidas mediante algoritmos hash MD5 aseguran la integridad y confidencialidad de la información.
4. **Potencial de la Inteligencia Artificial Administrada:** La integración nativa de Amazon Rekognition, Amazon Translate y Amazon Lex permitió incorporar capacidades avanzadas de biometría, traducción instantánea y procesamiento de lenguaje natural sin requerir el entrenamiento ni mantenimiento de modelos de machine learning propios.
5. **Arquitectura Serverless para Operaciones Especializadas:** La delegación de la carga de archivos pesados hacia una función AWS Lambda acoplada a API Gateway liberó al servidor central de tareas bloqueantes de I/O, mejorando el rendimiento global y la capacidad de respuesta del backend principal.
