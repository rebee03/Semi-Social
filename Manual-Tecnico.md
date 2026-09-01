# CloudCinema - Manual Técnico (Fase 2 & DB)

Este repositorio contiene la implementación del proyecto **CloudCinema** de la Práctica 1.

## Índice

- [CloudCinema - Manual Técnico (Fase 2 \& DB)](#cloudcinema---manual-técnico-fase-2--db)
  - [Índice](#índice)
  - [1. Datos de los Estudiantes](#1-datos-de-los-estudiantes)
  - [2. Descripción de la Arquitectura](#2-descripción-de-la-arquitectura)
    - [Componentes de la Arquitectura:](#componentes-de-la-arquitectura)
  - [3. Diagrama de la Base de Datos (E-R)](#3-diagrama-de-la-base-de-datos-e-r)
  - [4. Gestión de Accesos (IAM) y Políticas](#4-gestión-de-accesos-iam-y-políticas)
    - [A. Política para el Acceso a S3 (Bucket de Imágenes)](#a-política-para-el-acceso-a-s3-bucket-de-imágenes)
    - [B. Política Pública de Lectura para el Bucket S3](#b-política-pública-de-lectura-para-el-bucket-s3)
  - [5. Configuración de Red: Balanceador de Carga y Grupos de Destino](#5-configuración-de-red-balanceador-de-carga-y-grupos-de-destino)
    - [5.1 Load Balancer](#51-load-balancer)
    - [5.2 Target Groups](#52-target-groups)
    - [5.3 Security Groups](#53-security-groups)
    - [5.4 Network ACLs](#54-network-acls)
  - [6. Guía de Configuración de los Backends](#6-guía-de-configuración-de-los-backends)
    - [Requisitos Previos](#requisitos-previos)
    - [Configuración de Variables de Entorno (.env)](#configuración-de-variables-de-entorno-env)
    - [Ejecutar Backend Node.js (TypeScript)](#ejecutar-backend-nodejs-typescript)
    - [Ejecutar Backend Python](#ejecutar-backend-python)
    - [Ejecución usando Docker (Opcional - Recomendado para EC2)](#ejecución-usando-docker-opcional---recomendado-para-ec2)
  - [7. Resolución de Incidencias: Health Checks Fallidos en el ALB](#7-resolución-de-incidencias-health-checks-fallidos-en-el-alb)
    - [7.1 Síntoma](#71-síntoma)
    - [7.2 Proceso de diagnóstico](#72-proceso-de-diagnóstico)
    - [7.3 Causa raíz](#73-causa-raíz)
    - [7.4 Solución aplicada](#74-solución-aplicada)
    - [7.5 Comandos útiles para diagnóstico futuro](#75-comandos-útiles-para-diagnóstico-futuro)
  - [8. Recomendaciones y Próximos Pasos](#8-recomendaciones-y-próximos-pasos)
  - [9. Evidencias y Capturas de Pantalla](#9-evidencias-y-capturas-de-pantalla)

---

## 1. Datos de los Estudiantes

| Carné     | Nombre Completo               | Rol / Integrante                                |
| --------- | ----------------------------- | ----------------------------------------------- |
| 201902234 | Mathus Joaquin Tumax Sales    | Integrante 1 (Infraestructura S3/RDS)           |
| 202109705 | Juan Pablo Samayoa Ruiz       | Integrante 2 (Servidores y Backend Node/Python) |
| 202201432 | Jacklyn Akasha Cifuentes Ruiz | Integrante 3 (Registro/Login Frontend)          |
| 202200341 | Rebeca Ayline Torres Del Cid  | Integrante 4 (Catálogo y Playlist Frontend)     |
| 202112109 | Caros David de León Barrios   | Integrante 5 (Balanceador y Despliegue S3)      |

---

## 2. Descripción de la Arquitectura

La arquitectura de la aplicación está diseñada en la nube de **Amazon Web Services (AWS)** con el objetivo de garantizar alta disponibilidad, tolerancia a fallos y balanceo de carga de peticiones HTTP entre dos backends independientes:

```mermaid
graph TD
    Client[Cliente / App Web Estática S3] -->|HTTP Request :80| ALB[Application Load Balancer]
    ALB -->|50%| TGNode[Target Group tg-node - Puerto 3000]
    ALB -->|50%| TGPython[Target Group tg-python - Puerto 5000]
    TGNode --> EC2Node[EC2 Backend Node.js - Docker :3000]
    TGPython --> EC2Python[EC2 Backend Python - Docker :5000]
    EC2Node -->|Acceso a Datos| RDS[(Base de Datos RDS PostgreSQL)]
    EC2Node -->|Subida de Fotos| S3Bucket[Bucket S3: Imágenes]
    EC2Python -->|Acceso a Datos| RDS
    EC2Python -->|Subida de Fotos| S3Bucket
```

### Componentes de la Arquitectura:

- **Frontend Estático (S3)**: Alojado en un Bucket de S3 configurado como sitio web estático (`Practica1-Web-G12`).
- **Balanceador de Carga (ALB)**: `cloudcinema-alb-v2`, de tipo _Application Load Balancer_ e _Internet-facing_, desplegado en tres zonas de disponibilidad (`us-east-1a`, `us-east-1b`, `us-east-1c`) para tolerancia a fallos. Escucha en el puerto `HTTP:80` y distribuye el tráfico equitativamente (50% / 50%, sin stickiness) entre los dos Target Groups.
- **Servidor Backend 1 (Node.js)**: API REST construida con Express y el SDK oficial `@aws-sdk/client-s3`, expuesta en el puerto `3000` y registrada en el Target Group `tg-node`.
- **Servidor Backend 2 (Python)**: API REST espejo construida con Flask y el SDK oficial `boto3`, expuesta en el puerto `5000` y registrada en el Target Group `tg-python`.
- **Almacenamiento de Imágenes (S3)**: Bucket `Practica1-Images-G12` para guardar fotos de perfil (`Fotos_Perfil/`) y pósters (`Fotos_Peliculas/`).
- **Base de Datos Relacional (RDS - PostgreSQL)**: Instancia de base de datos compartida que almacena los registros de usuarios, catálogo de películas y listas de reproducción.

> Ambos backends exponen un endpoint `/health` que responde `200 OK`. Este endpoint es consultado periódicamente por el ALB para decidir si una instancia está en condiciones de recibir tráfico — ver la sección 7 para un caso real donde este mecanismo permitió detectar un problema de despliegue.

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
      "Action": ["s3:PutObject", "s3:PutObjectAcl"],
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

## 5. Configuración de Red: Balanceador de Carga y Grupos de Destino

Esta sección documenta la configuración exacta de red usada para exponer los backends a internet de forma balanceada, y sirve como referencia rápida para futuras depuraciones.

### 5.1 Load Balancer

| Propiedad               | Valor                                                      |
| ----------------------- | ---------------------------------------------------------- |
| Nombre                  | `cloudcinema-alb-v2`                                       |
| Tipo                    | Application Load Balancer                                  |
| Esquema                 | Internet-facing                                            |
| VPC                     | `vpc-08d06ba9cf909fb27`                                    |
| Zonas de disponibilidad | `us-east-1a`, `us-east-1b`, `us-east-1c`                   |
| DNS                     | `cloudcinema-alb-v2-150691316.us-east-1.elb.amazonaws.com` |
| Listener                | `HTTP:80` → Forward a `tg-node` (50%) y `tg-python` (50%)  |

**ARNs de referencia:**

- ALB: `arn:aws:elasticloadbalancing:us-east-1:632948245562:loadbalancer/app/cloudcinema-alb-v2/1188cf87000f19c8`
- `tg-node`: `arn:aws:elasticloadbalancing:us-east-1:632948245562:targetgroup/tg-node/68d38eb267e71fc8`
- `tg-python`: `arn:aws:elasticloadbalancing:us-east-1:632948245562:targetgroup/tg-python/a85741b8a2d4a989`

### 5.2 Target Groups

| Target Group | Protocolo : Puerto | Tipo de destino | Ruta de Health Check | Código de éxito | Umbral saludable / no saludable | Timeout / Intervalo |
| ------------ | ------------------ | --------------- | -------------------- | --------------- | ------------------------------- | ------------------- |
| `tg-node`    | HTTP : 3000        | Instance        | `/health`            | 200             | 3 / 2                           | 15s / 30s           |
| `tg-python`  | HTTP : 5000        | Instance        | `/health`            | 200             | 3 / 2                           | 15s / 30s           |

### 5.3 Security Groups

| Security Group            | Asociado a                     | Reglas Inbound                                               | Reglas Outbound           |
| ------------------------- | ------------------------------ | ------------------------------------------------------------ | ------------------------- |
| `cloudcinema-alb-sg`      | Load Balancer                  | `80/TCP`                                                     | All traffic → `0.0.0.0/0` |
| `CloudCinema-Backends-sg` | Instancias EC2 (Node y Python) | `3000/TCP`, `5000/TCP`, `22/TCP`, `80/TCP` desde `0.0.0.0/0` | All traffic               |

> **Nota importante:** la regla de salida (_outbound_) del Security Group del ALB es tan crítica como sus reglas de entrada. Si el ALB no tiene permiso de **salida** hacia el puerto de los backends, nunca podrá completar sus health checks, sin importar qué tan abiertas estén las reglas de entrada en las instancias.

### 5.4 Network ACLs

La subnet `subnet-08ed7372b7494b747` (us-east-1c), donde residen ambas instancias de backend, utiliza la Network ACL `acl-0452df7f919cc3ac7` con reglas `Allow All` tanto en inbound como en outbound (regla `100`), permitiendo todo el tráfico dentro de la VPC.

![target](/Practica_1/images/targetGroups.png)

![rules](/Practica_1/images/inboundRules.png)

---

## 6. Guía de Configuración de los Backends

### Requisitos Previos

1. Node.js (v18+) y npm instalados.
2. Python (v3.9+) y pip instalados.
3. Base de datos PostgreSQL inicializada mediante el archivo `database/schema.sql`.

### Configuración de Variables de Entorno (.env)

Crea un archivo `.env` en cada una de las carpetas de backend (`backend_node/` y `backend_python/`) basándote en los archivos `.env.example`. **El valor de `PORT` debe ser distinto en cada backend**, y debe coincidir tanto con el puerto expuesto en Docker como con el configurado en su Target Group correspondiente (ver sección 5.2):

`backend_node/.env`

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

`backend_python/.env`

```env
PORT=5000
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
- **Producción (Compilado)**:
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

- **Node.js (TypeScript)**:

  ```bash
  cd backend_node
  # Construir imagen
  docker build -t cloudcinema-node .
  # Correr contenedor (lee las variables de tu archivo .env automáticamente)
  docker run -d -p 3000:3000 --env-file .env --name cloudcinema-node-app cloudcinema-node
  ```

- **Python (Flask)**:
  ```bash
  cd backend_python
  # Construir imagen
  docker build -t cloudcinema-python .
  # Correr contenedor
  docker run -d -p 5000:5000 --env-file .env --name cloudcinema-python-app cloudcinema-python
  ```

> 💡 **Tip:** después de levantar el contenedor en una instancia EC2, verifica con `docker ps` cuál backend quedó corriendo y en qué puerto **antes** de registrar esa instancia en su Target Group. La etiqueta (`Name` tag) de la instancia es solo una referencia visual — no garantiza qué servicio está realmente corriendo dentro (ver el caso real en la sección 7).

---

## 7. Resolución de Incidencias: Health Checks Fallidos en el ALB

Durante el despliegue final se presentó un problema donde **ambos Target Groups (`tg-node` y `tg-python`) permanecían en estado `Unhealthy`** de forma persistente, a pesar de que ambos backends respondían correctamente (`200 OK`) al probarse manualmente desde el navegador. Esta sección documenta el proceso de diagnóstico seguido y la causa raíz encontrada, como referencia para el equipo ante problemas similares en el futuro.

### 7.1 Síntoma

- `tg-node` (puerto 3000): 1 target registrado, estado **Unhealthy**.
- `tg-python` (puerto 5000): 1 target registrado, estado **Unhealthy**.
- Ambos backends respondían `200 OK` en `/health` al probarlos directamente desde el navegador/curl fuera de AWS.
- El detalle que mostraba la consola de AWS era genérico (`"Health checks failed"`), sin especificar la causa exacta.

### 7.2 Proceso de diagnóstico

Se descartaron capas de red de forma sistemática, de la más común a la menos común:

1. **Security Groups de las instancias** (`CloudCinema-Backends-sg`): puertos 3000, 5000, 22 y 80 abiertos por TCP desde `0.0.0.0/0`. Correcto.
2. **Security Group del ALB** (`cloudcinema-alb-sg`): inbound en el puerto 80 y, sobre todo, _outbound_ configurado como "All traffic" hacia `0.0.0.0/0`. Correcto.
3. **Network ACLs** de la subnet `subnet-08ed7372b7494b747`: reglas `Allow All` en ambas direcciones. Correcto.
4. **Firewall a nivel de sistema operativo** en cada instancia (`sudo iptables -L -n`, `sudo ufw status`): sin bloqueos activos; las únicas reglas presentes eran las generadas automáticamente por Docker para publicar los contenedores. Correcto.
5. **Conectividad interna dentro de la VPC**: desde cada instancia se ejecutó `curl` hacia la IP privada y puerto de la otra instancia. Ambas pruebas fueron exitosas, lo que aisló el problema exclusivamente al Load Balancer (la red interna de la VPC funcionaba sin restricciones).
6. **AWS VPC Reachability Analyzer** e inspección manual de las interfaces de red (ENI) del ALB y de las instancias, para mapear con certeza qué _Instance ID_ correspondía a cada dirección IP pública y privada.

### 7.3 Causa raíz

Al cruzar la información de las ENIs con la salida de `docker ps` ejecutado directamente en cada instancia, se descubrió que **la etiqueta (`Name` tag) de cada instancia EC2 no coincidía con el backend real desplegado en su contenedor Docker**, y en consecuencia las instancias habían sido registradas en el Target Group equivocado:

**Antes de la corrección:**

| Target Group | Instancia registrada  | Puerto que revisa | Name tag (EC2)   | Contenedor real corriendo              | Estado       |
| ------------ | --------------------- | ----------------- | ---------------- | -------------------------------------- | ------------ |
| `tg-node`    | `i-063c1bc8716ded03e` | 3000              | `EC2_NodeJS_G12` | `cloudcinema-python-app` (puerto 5000) | ❌ Unhealthy |
| `tg-python`  | `i-0ac8e440a8b9cd0ec` | 5000              | `EC2_Python_G12` | `cloudcinema-node-app` (puerto 3000)   | ❌ Unhealthy |

Cada Target Group hacía health check contra un puerto donde, literalmente, no había ningún servicio escuchando — de ahí el estado `Unhealthy` permanente, a pesar de que toda la configuración de red (Security Groups, NACLs, rutas) era correcta desde el inicio.

### 7.4 Solución aplicada

1. Se dio de baja (_Deregister_) cada instancia de su Target Group incorrecto.
2. Se registró cada instancia en el Target Group correspondiente al servicio que **realmente** ejecuta (verificado con `docker ps`), no al que sugería su etiqueta de nombre:

**Después de la corrección:**

| Target Group | Instancia registrada  | Puerto que revisa | Contenedor real corriendo              | Estado  |
| ------------ | --------------------- | ----------------- | -------------------------------------- | ------- |
| `tg-node`    | `i-0ac8e440a8b9cd0ec` | 3000              | `cloudcinema-node-app` (puerto 3000)   | Healthy |
| `tg-python`  | `i-063c1bc8716ded03e` | 5000              | `cloudcinema-python-app` (puerto 5000) | Healthy |

3. Tras un ciclo de health check (~30-60 segundos), ambos targets pasaron a estado `Healthy`.

> **Lección aprendida:** al registrar una instancia en un Target Group, no basta con confiar en el nombre/etiqueta (`Name` tag) de la instancia EC2. Siempre se debe verificar directamente en la instancia — por ejemplo con `docker ps` o `sudo ss -tlnp` — cuál es el servicio que realmente está corriendo y en qué puerto, **antes** de asociarla a un Target Group. Esto evita horas de depuración revisando capas de red que, en este caso, ya estaban correctamente configuradas desde el inicio.

### 7.5 Comandos útiles para diagnóstico futuro

```bash
# Ver contenedores corriendo y en qué puerto están publicados
sudo docker ps

# Revisar reglas de firewall del sistema operativo
sudo iptables -L -n
sudo ufw status

# Confirmar el Instance ID de la máquina en la que se está conectado (vía SSH)
curl http://169.254.169.254/latest/meta-data/instance-id

# Probar conectividad interna hacia otra instancia de la misma VPC
curl http://<IP_PRIVADA_DESTINO>:<PUERTO>/health

# Capturar tráfico entrante en un puerto especifico, para confirmar si el
# Load Balancer esta llegando a la instancia
sudo timeout 40 tcpdump -i any port <PUERTO> -n -vv
```

![estadotarget](/Practica_1/images/healthy.png)

---

## 8. Recomendaciones y Próximos Pasos

- **Restringir los Security Groups**: hoy los puertos 3000, 5000 y 22 están abiertos a `0.0.0.0/0`. Se recomienda, cuando sea posible, usar como _source_ el Security Group del ALB (`cloudcinema-alb-sg`) en lugar de todo internet, y restringir el puerto 22 (SSH) a la IP del equipo de desarrollo.
- **Agregar un listener HTTPS (443)**: con un certificado de AWS Certificate Manager, especialmente si el frontend en S3 se sirve mediante HTTPS (por ejemplo con CloudFront) — de lo contrario el navegador puede bloquear las peticiones al backend por "mixed content".
- **Configurar CORS explícitamente**: en ambos backends (Node y Python), si el frontend (S3/CloudFront) y el backend (ALB) terminan en dominios distintos.
- **Mantener este manual actualizado** con la asociación real Instance ID ↔ servicio desplegado, para evitar que el problema documentado en la sección 7 vuelva a ocurrir con instancias nuevas.

---

## 9. Evidencias y Capturas de Pantalla

_(Por favor, inserta aquí las capturas de pantalla de AWS una vez desplegados los servicios)_

- **Buckets de S3**:
  ![bucket](/Practica_1/images/bucket.jpeg)
- **Instancias EC2**:
  ![instancias](/Practica_1/images/instancias.png)
- **Target Groups**:
  ![healthyss](/Practica_1/images/healthy.png)
  ![healthyss](/Practica_1/images/pythonhealty.png)
- **Aplicación Web**:
  ![s3](/Practica_1/images/inicio.png)
  ![s3](/Practica_1/images/registro.jpeg)
  ![s3](/Practica_1/images/pantallaprinciopal.jpeg)
  ![s3](/Practica_1/images/editar.jpeg)
