#!/bin/bash

# Script para iniciar el servidor Node.js en producción

cd /var/www/agubot.ddns.net/Gimnasia

echo "🚀 Iniciando servidor Node.js para Gimnasia App..."
echo "📊 Puerto: 3001"
echo "🌐 Dominio: https://agubot.ddns.net:3001"

# Verificar si ya hay un proceso corriendo
if pgrep -f "node server.js" > /dev/null; then
    echo "⚠️  Ya hay un servidor corriendo. Deteniéndolo..."
    pkill -f "node server.js"
    sleep 2
fi

# Iniciar el servidor en background
nohup node server.js > server.log 2>&1 &

# Obtener el PID del proceso
SERVER_PID=$!
echo "✅ Servidor iniciado con PID: $SERVER_PID"
echo "📋 Log disponible en: server.log"
echo "🔧 Para detener: kill $SERVER_PID"

# Esperar un momento para verificar que se inició correctamente
sleep 3

if pgrep -f "node server.js" > /dev/null; then
    echo "🎉 Servidor funcionando correctamente!"
    echo "🌐 API disponible en: https://agubot.ddns.net:3001/api/"
else
    echo "❌ Error al iniciar el servidor. Revisa server.log"
fi