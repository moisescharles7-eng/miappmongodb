# 1. Usar una imagen oficial y ligera de Node.js como base
FROM node:18-alpine

# 2. Crear y definir el directorio de trabajo dentro del contenedor
WORKDIR /usr/src/app

# 3. Copiar los archivos de dependencias primero (aprovecha la caché de Docker)
COPY package*.json ./

# 4. Instalar las dependencias de producción de Node.js
RUN npm install

# 5. Copiar el resto del código de tu aplicación al contenedor
COPY . .

# 6. Informar a Docker el puerto en el que escucha tu servidor Express
EXPOSE 3000

# 7. Comando para arrancar la aplicación cuando el contenedor se inicie
CMD ["node", "server.js"]
