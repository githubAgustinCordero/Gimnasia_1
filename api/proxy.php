<?php
// Proxy simple para el API de Node.js
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS, PUT, DELETE');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

// Manejar preflight OPTIONS
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Obtener la ruta solicitada
$request_uri = $_SERVER['REQUEST_URI'];
$path = parse_url($request_uri, PHP_URL_PATH);

// Extraer el endpoint de la API
if (preg_match('#/Gimnasia/api/(.+)#', $path, $matches)) {
    $endpoint = $matches[1];
} else {
    http_response_code(404);
    echo json_encode(['error' => 'Endpoint no encontrado']);
    exit();
}

// URL del servidor Node.js
$node_url = "http://localhost:3001/api/" . $endpoint;

// Preparar la petición
$method = $_SERVER['REQUEST_METHOD'];
$headers = [
    'Content-Type: application/json',
    'User-Agent: PHP-Proxy/1.0'
];

// Obtener el cuerpo de la petición para POST/PUT
$postData = null;
if (in_array($method, ['POST', 'PUT', 'PATCH'])) {
    $postData = file_get_contents('php://input');
}

// Configurar cURL
$ch = curl_init();
curl_setopt_array($ch, [
    CURLOPT_URL => $node_url,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_FOLLOWLOCATION => true,
    CURLOPT_TIMEOUT => 10,
    CURLOPT_CUSTOMREQUEST => $method,
    CURLOPT_HTTPHEADER => $headers,
    CURLOPT_SSL_VERIFYPEER => false,
    CURLOPT_POSTFIELDS => $postData
]);

// Ejecutar petición
$response = curl_exec($ch);
$httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
$error = curl_error($ch);
curl_close($ch);

// Manejar errores de cURL
if ($error) {
    http_response_code(503);
    echo json_encode([
        'error' => 'Error de conexión con el servidor backend',
        'details' => $error,
        'node_url' => $node_url
    ]);
    exit();
}

// Enviar respuesta
http_response_code($httpCode);
echo $response;
?>