#!/bin/bash

# Script para agregar configuración de Gimnasia a Nginx
# Este script debe ejecutarse como root o con sudo

echo "🔧 Agregando configuración de Gimnasia a Nginx..."

# Crear archivo temporal con la nueva configuración
cat > /tmp/gimnasia_config << 'EOF'

   # Redirect para Gimnasia sin trailing slash
   location /Gimnasia {
       return 301 /Gimnasia/;
   }

   # Bloque de ubicación para Gimnasia
   location /Gimnasia/ {
       alias /var/www/agubot.ddns.net/Gimnasia/;
       index index.html index.htm;
   }
   
   # Proxy para API de Gimnasia - conecta con el servidor Node.js en puerto 3001
   location /Gimnasia/api/ {
       proxy_pass http://127.0.0.1:3001/api/;
       proxy_http_version 1.1;
       proxy_set_header Upgrade $http_upgrade;
       proxy_set_header Connection 'upgrade';
       proxy_set_header Host $host;
       proxy_set_header X-Real-IP $remote_addr;
       proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       proxy_set_header X-Forwarded-Proto $scheme;
       proxy_cache_bypass $http_upgrade;
       
       # Headers CORS
       add_header Access-Control-Allow-Origin "*" always;
       add_header Access-Control-Allow-Methods "GET, POST, OPTIONS, PUT, DELETE" always;
       add_header Access-Control-Allow-Headers "Content-Type, Authorization" always;
       
       # Manejar preflight OPTIONS
       if ($request_method = 'OPTIONS') {
           add_header Access-Control-Allow-Origin "*" always;
           add_header Access-Control-Allow-Methods "GET, POST, OPTIONS, PUT, DELETE" always;
           add_header Access-Control-Allow-Headers "Content-Type, Authorization" always;
           return 204;
       }
   }
EOF

# Insertar la configuración antes de la última llave de cierre
sed -i '/^}$/i\
# === CONFIGURACION GIMNASIA (agregado automaticamente) ===' /etc/nginx/sites-available/misitio

# Agregar el contenido
sed -i '/^# === CONFIGURACION GIMNASIA/r /tmp/gimnasia_config' /etc/nginx/sites-available/misitio

# Limpiar archivo temporal
rm /tmp/gimnasia_config

echo "✅ Configuración agregada"
echo "🔍 Verificando sintaxis de Nginx..."

if nginx -t; then
    echo "✅ Sintaxis correcta"
    echo "🔄 Recargando Nginx..."
    systemctl reload nginx
    echo "🎉 ¡Nginx configurado correctamente!"
    echo ""
    echo "🌐 Tu API ahora está disponible en:"
    echo "   https://agubot.ddns.net/Gimnasia/api/health"
    echo "   https://agubot.ddns.net/Gimnasia/api/users"
    echo "   https://agubot.ddns.net/Gimnasia/api/data"
else
    echo "❌ Error en la sintaxis. Revirtiendo cambios..."
    cp /etc/nginx/sites-available/misitio.backup /etc/nginx/sites-available/misitio
    echo "🔄 Configuración revertida"
fi