#!/bin/bash
# Script para iniciar los servicios de CerebroNico en AI Studio y exponer puertos mediante ngrok
# Requisitos: node, npm y ngrok instalados en el entorno de AI Studio.

# 1. Instalar dependencias (si no están instaladas)
if [ -f "package.json" ]; then
  echo "Instalando dependencias..."
  npm install
else
  echo "No se encontró package.json. Saltando instalación de dependencias."
fi

# 2. Iniciar el servidor principal (puerto 3000)
echo "Iniciando servidor en puerto 3000..."
nohup node web-cerebronico-v1.97.3/server.ts > server.log 2>&1 &
SERVER_PID=$!

echo "Servidor iniciado con PID $SERVER_PID"

# 3. Iniciar el sandbox (puerto 3500) – ya está incluido en server.ts
# El script server.ts lanza un segundo servidor en el puerto 3500.
# Esperamos unos segundos para que ambos servidores estén activos.
sleep 5

# 4. Exponer puertos mediante ngrok (si está disponible)
# Nota: ngrok debe estar autenticado previamente.
if command -v ngrok >/dev/null 2>&1; then
  echo "Exponiendo puertos con ngrok..."
  # Exponer puerto 3000 (IDE)
  ngrok http 3000 &
  # Exponer puerto 3500 (sandbox)
  ngrok http 3500 &
  # Exponer puerto 5000 (puente PC) – si el proceso está corriendo
  # Aquí asumimos que el puente se inicia con otro script o proceso.
else
  echo "ngrok no está instalado. Los puertos no serán expuestos públicamente."
fi

# 5. Mensaje final
echo "Todos los servicios están iniciados."

echo "PID del servidor: $SERVER_PID"

# Mantener el script activo para que los procesos no terminen al cerrar la sesión.
wait $SERVER_PID
