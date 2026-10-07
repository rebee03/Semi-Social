# Manual Técnico - Práctica 2: TaskFlow + CloudDrive

## 1. Datos de los Estudiantes

| Carné     | Nombre Completo               | Rol / Integrante |
| --------- | ----------------------------- | ---------------- |
| 201902234 | Mathus Joaquin Tumax Sales    | Integrante 1     |
| 202109705 | Juan Pablo Samayoa Ruiz       | Integrante 2     |
| 202112109 | Carlos David de León Barrios  | Integrante 3     |
| 202200341 | Rebeca Ayline Torres Del Cid  | Integrante 4     |
| 202201432 | Jacklyn Akasha Cifuentes Ruiz | Integrante 5     |

**Grupo:** 12  
**Curso:** Seminario de Sistemas 1 - Sección B  
**Semestre:** 2S 2026

---

## 2. Descripción de la Arquitectura Utilizada

La arquitectura de la aplicación **TaskFlow + CloudDrive** se diseñó bajo un modelo de alta disponibilidad, redundancia y procesamiento distribuido, utilizando dos proveedores de nube pública simultáneamente para contrastar sus servicios equivalentes: **Amazon Web Services (AWS)** y **Microsoft Azure**.

### Arquitectura en AWS

- **Frontend:** Alojado en un bucket público de **Amazon S3** como sitio web estático.

  **Endpoint:**
  `http://practica2semi1b2s2026paginawebg12.s3-website-us-east-1.amazonaws.com`

- **Cómputo (Backend):** Dos instancias de **Amazon EC2** (Linux). Una ejecuta Node.js y otra Python.

- **Alta Disponibilidad:** Un **Elastic Load Balancer (ELB)** distribuye el tráfico equitativamente y verifica el estado mediante la ruta `/health` para garantizar la tolerancia a fallos.

- **Base de Datos:** Instancia de **Amazon RDS** (PostgreSQL), sirviendo como almacenamiento unificado con credenciales encriptadas.

  **Endpoint:**
  `taskflow.c5s8ccic2qh4.us-east-2.rds.amazonaws.com`

- **Serverless (Carga de Archivos):** **AWS Lambda** y **Amazon API Gateway** manejan la subida de imágenes y documentos a un bucket de S3.

  **Bucket:**
  `practica2semi1b2s2026archivosg12`

### Arquitectura en Azure

- **Frontend:** Alojado en el contenedor especial `$web` de **Azure Blob Storage**.

  **Endpoint:**
  `http://taskflowstorageg12.z13.web.core.windows.net/login`

- **Cómputo (Backend):** Dos **Azure Virtual Machines (VMs)** (Ubuntu 22.04 LTS / 24.04 LTS, tamaño Standard_B1s) corriendo Node.js y Python.

- **Alta Disponibilidad:** **Azure Load Balancer** (SKU Standard, Público) que redirige el tráfico TCP (puerto 80) hacia el Backend Pool compuesto por ambas VMs.

- **Serverless (Carga de Archivos):** Aplicaciones en **Azure Functions** (Runtime Node.js v20 / Python 3.11) integradas con **Azure API Management (APIM)** para subir blobs al contenedor público.

  **Contenedor:**
  `practica2semi1b1s2026archivosg12`

  **API URL:**
  `https://apim-taskflow-g12.azure-api.net`

---

## 3. Guía de Configuración y Despliegue Técnico

Para asegurar la paridad en los entornos, los backends fueron contenerizados y gestionados mediante procesos en segundo plano.

### 3.1. Despliegue de Contenedores Docker (AWS)

En las instancias EC2, los servicios se levantaron utilizando las imágenes preconfiguradas y mapeando los puertos internos al puerto 80 público.

#### Backend Node.js

```bash
sudo docker pull samashoas/taskflow-backend-node:latest
sudo docker run -d -p 80:3000 --env-file .env --name taskflow-node-app samashoas/taskflow-backend-node:latest
```

#### Backend Python

```bash
sudo docker pull samashoas/taskflow-backend-python:latest
sudo docker run -d -p 80:5000 --env-file .env --name taskflow-python-app samashoas/taskflow-backend-python:latest
```

### 3.2. Configuración de Red y Despliegue en Azure Virtual Machines

Se implementó una Virtual Network (VNet) asociada a un Network Security Group (NSG), permitiendo el tráfico entrante en los puertos:

- **22** - SSH
- **80** - HTTP
- **3000** - Node.js
- **5000** - Python

#### Configuración en VM Node.js

El backend fue desplegado utilizando PM2 para mantener el proceso activo tras reiniciar la instancia.

```bash
sudo apt update && sudo apt upgrade -y
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs git
npm install
sudo npm install -g pm2
npm run build
pm2 start dist/index.js --name "taskflow-node"
pm2 save
pm2 startup
```

#### Configuración en VM Python

El backend fue desplegado utilizando un entorno virtual y Gunicorn, administrado mediante PM2.

```bash
sudo apt update && sudo apt install -y python3 python3-pip python3-venv git
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt gunicorn
sudo npm install -g pm2
pm2 start "venv/bin/gunicorn -w 2 -b 0.0.0.0:5000 app:app" --name "taskflow-python"
pm2 save
```

### 3.3. Tolerancia a Fallos (Load Balancers)

Tanto en el ELB de AWS como en el Azure Load Balancer, se configuró una Health Probe (Sonda de estado) apuntando a la ruta `/health` por el puerto 80, con un intervalo de 5 segundos.

Las reglas de balanceo distribuyen las peticiones HTTP sin persistencia de sesión.

Al apagar intencionalmente la VM de Node.js, el balanceador redirige el 100% del tráfico a la VM de Python, manteniendo el sistema operativo y disponible para los usuarios.

---

## 4. Descripción de los Usuarios IAM y sus Políticas

El manejo de identidades se configuró siguiendo el principio de menor privilegio.

### 4.1. Identidades y Políticas en AWS

#### Usuario Administrador / EC2

Se aprovisionaron usuarios IAM con políticas granulares exclusivas para la configuración y administración de servicios específicos:

- **EC2**
- **S3**
- **RDS**

#### Rol de Ejecución Lambda (`LambdaExecutionRole`)

Se configuró un rol de ejecución para las funciones Lambda con los siguientes permisos:

- Asignación de la política `AWSLambdaBasicExecutionRole` para escritura de métricas y registros en CloudWatch.
- Política personalizada restringida para ejecutar:
  - `s3:PutObject`
  - `s3:GetObject`

Estos permisos se limitaron exclusivamente al bucket:
`practica2semi1b2s2026archivosg12`

### 4.2. Roles y Permisos en Azure (RBAC)

#### Azure Functions Managed Identity (System-assigned)

Se activó la identidad administrada para la Function App.

Posteriormente, se le asignó el rol: **Storage Blob Data Contributor** a nivel del Storage Account.

Esto autoriza a la función serverless a subir y modificar blobs de forma nativa, sin exponer cadenas de conexión en texto plano.

---

## 5. Capturas de Pantalla de los Recursos

### 5.1. Entorno de Amazon Web Services (AWS)

- **S3 (Buckets de Frontend y Archivos)**
  ![S3 Bucket Frontend](./img/BucketS3.png)

- **EC2 (Instancias Node.js y Python)**
  ![EC2 Instances](./img/EC2Instances.jpeg)

- **Elastic Load Balancer (ELB)**
  ![AWS ELB](./img/LoadBalancer.png)

- **Base de Datos RDS**
  ![Amazon RDS](./img/RDSDataBase.png)

- **AWS Lambda & API Gateway**
  ![Lambda & API Gateway](./img/LambdaFunctions.png)

  ![Lambda & API Gateway](./img/APIGateway.png)

### 5.2. Entorno de Microsoft Azure

- **Azure Blob Storage (Static Web & CloudDrive Containers)**
  ![Blob Storage](./img/Static%20Web.jpeg)

  ![Blob Storage](./img/Contenedores.jpeg)

- **Azure Virtual Machines (Ubuntu VMs Node y Python)**
  ![Azure VMs](./img/VM.jpeg)

- **Azure Load Balancer (Reglas y Backend Pool)**
  ![Azure Load Balancer](./img/Load%20Balancer.jpeg)

- **Azure Functions**
  ![Azure Functions](./img/Funciones.jpeg)

- **Azure API Management (APIM)**
  ![API Management](./img/APIM.jpeg)

  ![API Management](./img/API.jpeg)

---

## 6. Conclusión sobre las Diferencias Percibidas entre Azure y AWS

Tras implementar la misma arquitectura en ambas plataformas, se destacan las siguientes diferencias clave:

### 6.1. Agrupación de Recursos y Eliminación

- **Azure** emplea _Resource Groups_, simplificando sustancialmente el aprovisionamiento conjunto y el control del ciclo de vida de los recursos.
- **AWS** gestiona los recursos de forma independiente, apoyándose principalmente en _Tags_ (Etiquetas) para realizar agrupaciones lógicas.

### 6.2. Gestión de Identidad y Autenticación

- **AWS** utiliza un servicio IAM basado en documentos JSON altamente granulares.
- **Azure** integra su directorio con RBAC (Role-Based Access Control) y hace un uso eficiente de _Managed Identities_ para intercomunicar servicios sin necesidad de utilizar credenciales estáticas.

### 6.3. Cómputo en Serverless

- Las **AWS Lambda** frecuentemente requieren acoplarse con API Gateway para proporcionar un mecanismo de enrutamiento HTTP público.
- En **Azure Functions**, los HTTP Triggers son una funcionalidad intrínseca, facilitando el inicio rápido de endpoints HTTP. Sin embargo, API Management puede utilizarse para implementar políticas avanzadas, como configuraciones de CORS y administración de APIs.

### 6.4. Balanceo de Carga

- **Azure Load Balancer** segmenta su configuración en componentes explícitos, tales como: Frontend IP, Backend Pools, Health Probes y Load Balancing Rules.
- El **Elastic Load Balancer** de AWS unifica este proceso mediante la vinculación de Listeners con Target Groups.

### 6.5. Almacenamiento Estático

- **Amazon S3** opera mediante Buckets, configurados mediante políticas de acceso y políticas JSON.
- **Azure** utiliza una jerarquía basada en Storage Accounts que alojan diferentes Containers, automatizando la exposición web mediante el contenedor reservado `$web`.

En términos generales, ambas plataformas permiten construir arquitecturas altamente disponibles y escalables. Sin embargo, presentan diferencias importantes en la organización de recursos, administración de identidades, servicios serverless, balanceo de carga y almacenamiento estático. La implementación de TaskFlow + CloudDrive permitió comprobar de manera práctica que ambos proveedores ofrecen servicios equivalentes, aunque con diferentes modelos de configuración y administración.

---

## Diagramas de la arquitectura en la nube, infraestructura y Entidad-Relación

### Arquitectura General de la Aplicación TaskFlow + CloudDrive

Acá se ilustra el flujo general de la aplicación, mostrando cómo el usuario interactúa con la capa de frontend estático alojada en Amazon S3 o Azure Blob Storage. 

![Diagrama](./img/Diagrama.jpeg)

### Topología Detallada de Red y Servicios (AWS y Microsoft Azure)

En este esquema se detalla la configuración específica y la separación de entornos entre AWS Cloud (izquierda) y Microsoft Azure Cloud (derecha). Se puede observar cómo ambas infraestructuras comparten la misma base de datos centralizada (Amazon RDS).

![Arquitectura](./img/Arquitectura.jpeg)

### Modelo Entidad-Relación (ER) de la Base de Datos

Se representa la estructura de la base de datos relacional alojada en Amazon RDS. El modelo consta de tres tablas principales: users (usuarios), tasks (tareas) y files (archivos).

![ER](./img/ER.jpeg)

---