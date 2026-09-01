# Etapa 1: Construcción (Build)
FROM node:20-alpine AS build

WORKDIR /app

COPY package*.json ./

RUN npm install

COPY . .

# Argumento opcional para definir la URL del backend durante la construcción (si no se pasa, Vite lee el archivo .env)
ARG VITE_API_URL

RUN npm run build

# Etapa 2: Servidor de Producción con Nginx
FROM nginx:alpine

# Copiar artefactos construidos desde la etapa anterior
COPY --from=build /app/dist /usr/share/nginx/html

# Copiar configuración de Nginx con soporte para React Router
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
