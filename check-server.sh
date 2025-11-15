#!/bin/bash

echo "🔧 Configurando acceso al servidor Node.js..."

# Verificar puertos abiertos
echo "📊 Puertos actualmente en uso:"
netstat -tlnp | grep -E ":300[0-9]"

# Verificar si el servidor está corriendo
if pgrep -f "node server.js" > /dev/null; then
    echo "✅ Servidor Node.js está ejecutándose"
else
    echo "❌ Servidor Node.js NO está ejecutándose"
    echo "💡 Ejecuta: ./start-server.sh"
    exit 1
fi

# Probar conexión local
echo ""
echo "🔍 Probando conexión local..."
curl -s http://localhost:3001/api/health | head -5

echo ""
echo "🌐 URLs para probar desde el navegador:"
echo "   - Aplicación: https://agubot.ddns.net/Gimnasia/"
echo "   - Test: https://agubot.ddns.net/Gimnasia/backend-test.html"

echo ""
echo "🔧 Si no funciona desde internet, es posible que necesites:"
echo "   1. Configurar proxy reverso en Nginx"
echo "   2. Abrir puerto 3001 en el router/firewall"
echo "   3. Agregar configuración SSL"

echo ""
echo "📋 Configuración sugerida para Nginx:"
echo "location /Gimnasia/api/ {"
echo "    proxy_pass http://localhost:3001/api/;"
echo "    proxy_http_version 1.1;"
echo "    proxy_set_header Upgrade \$http_upgrade;"
echo "    proxy_set_header Connection 'upgrade';"
echo "    proxy_set_header Host \$host;"
echo "    proxy_set_header X-Real-IP \$remote_addr;"
echo "    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;"
echo "    proxy_set_header X-Forwarded-Proto \$scheme;"
echo "    proxy_cache_bypass \$http_upgrade;"
echo "}"