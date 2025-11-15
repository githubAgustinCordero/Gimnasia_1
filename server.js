const express = require('express');
const path = require('path');
const cors = require('cors');
const https = require('https');
const http = require('http');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const session = require('express-session');
const Database = require('./database');

const app = express();
const PORT = process.env.PORT || 3001;
const HTTPS_PORT = 3002;
// Secrets por variables de entorno en producción
const JWT_SECRET = process.env.GYM_JWT_SECRET || 'gimnasia_app_secret_key_2025'; // En producción usar variable de entorno

// Inicializar base de datos SQLite
const db = new Database();

// Middleware
app.use(cors({
  origin: ['https://agubot.ddns.net', 'http://localhost:3001', 'http://localhost:3000'],
  credentials: true
}));

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  secret: JWT_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { 
    secure: false, // En producción con HTTPS poner true
    maxAge: 24 * 60 * 60 * 1000 // 24 horas
  }
}));

// Middleware de autenticación
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ error: 'Token de acceso requerido' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Token inválido o expirado' });
    }
    req.user = user;
    next();
  });
};

// ===== RUTAS PÚBLICAS (sin autenticación) =====

app.get('/api/health', async (req, res) => {
  try {
    const userCount = await db.countUsers();
    res.json({ 
      status: 'OK', 
      message: 'Servidor de Gimnasia funcionando correctamente',
      timestamp: new Date().toISOString(),
      users: userCount,
      database: 'SQLite'
    });
  } catch (error) {
    res.status(500).json({
      status: 'ERROR',
      message: 'Error conectando a la base de datos',
      error: error.message
    });
  }
});

// REGISTRO
app.post('/api/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    
    if (!name || !email || !password) {
      return res.status(400).json({ 
        error: 'Nombre, email y contraseña son requeridos' 
      });
    }

    // Verificar si el usuario ya existe
    const existingUser = await db.findUserByEmail(email);
    if (existingUser) {
      return res.status(409).json({ 
        error: 'El email ya está registrado' 
      });
    }

    // Hash de la contraseña
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // Crear nuevo usuario en la base de datos
    const newUser = await db.createUser({
      name,
      email,
      password: hashedPassword
    });

    res.status(201).json({
      message: 'Usuario registrado correctamente',
      user: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        created_at: newUser.created_at
      }
    });

  } catch (error) {
    console.error('Error en registro:', error);
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      res.status(409).json({ error: 'El email ya está registrado' });
    } else {
      res.status(500).json({ error: 'Error interno del servidor' });
    }
  }
});

// LOGIN
app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ 
        error: 'Email y contraseña son requeridos' 
      });
    }

    // Buscar usuario en la base de datos
    const user = await db.findUserByEmail(email);
    if (!user) {
      return res.status(401).json({ 
        error: 'Credenciales incorrectas' 
      });
    }

    // Verificar contraseña
    const passwordMatch = await bcrypt.compare(password, user.password);
    if (!passwordMatch) {
      return res.status(401).json({ 
        error: 'Credenciales incorrectas' 
      });
    }

    // Generar token JWT
    const token = jwt.sign(
      { 
        userId: user.id, 
        email: user.email,
        name: user.name
      },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      message: 'Login exitoso',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email
      }
    });

  } catch (error) {
    console.error('Error en login:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// ===== RUTAS PROTEGIDAS (requieren autenticación) =====

// Verificar token
app.get('/api/verify-token', authenticateToken, (req, res) => {
  res.json({
    valid: true,
    user: {
      id: req.user.userId,
      name: req.user.name,
      email: req.user.email
    }
  });
});

// Obtener perfil del usuario
app.get('/api/profile', authenticateToken, async (req, res) => {
  try {
    const user = await db.findUserById(req.user.userId);
    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    res.json({
      id: user.id,
      name: user.name,
      email: user.email,
      created_at: user.created_at,
      stats: {
        totalWorkouts: user.total_workouts || 0,
        totalTime: user.total_time || 0,
        favoriteExercise: user.favorite_exercise,
        lastWorkoutDate: user.last_workout_date
      }
    });
  } catch (error) {
    console.error('Error obteniendo perfil:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// Obtener entrenamientos del usuario
app.get('/api/my-workouts', authenticateToken, async (req, res) => {
  try {
    const workouts = await db.getUserWorkouts(req.user.userId);
    res.json(workouts);
  } catch (error) {
    console.error('Error obteniendo entrenamientos:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// Agregar entrenamiento
app.post('/api/my-workouts', authenticateToken, async (req, res) => {
  try {
    const { exercise, sets, reps, weight, notes } = req.body;
    
    if (!exercise) {
      return res.status(400).json({ error: 'Ejercicio es requerido' });
    }

    const workout = await db.createWorkout({
      user_id: req.user.userId,
      exercise,
      sets: sets || 1,
      reps: reps || 1,
      weight: weight || 0,
      notes: notes || ''
    });

    res.status(201).json({
      message: 'Entrenamiento agregado correctamente',
      workout
    });
  } catch (error) {
    console.error('Error agregando entrenamiento:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// Obtener ejercicios disponibles
app.get('/api/exercises', (req, res) => {
  const exercises = [
    { id: 1, name: 'Flexiones', category: 'Pecho', difficulty: 'Principiante' },
    { id: 2, name: 'Sentadillas', category: 'Piernas', difficulty: 'Principiante' },
    { id: 3, name: 'Dominadas', category: 'Espalda', difficulty: 'Intermedio' },
    { id: 4, name: 'Press de Banca', category: 'Pecho', difficulty: 'Intermedio' },
    { id: 5, name: 'Peso Muerto', category: 'Espalda', difficulty: 'Avanzado' },
    { id: 6, name: 'Sentadilla con Peso', category: 'Piernas', difficulty: 'Intermedio' }
  ];
  res.json(exercises);
});

// Estadísticas públicas
app.get('/api/stats', async (req, res) => {
  try {
    const stats = await db.getGeneralStats();
    
    res.json({
      totalUsers: stats.total_users || 0,
      totalWorkouts: stats.total_workouts || 0,
      activeToday: stats.active_today || 0,
      popularExercise: stats.popular_exercise || 'Flexiones'
    });
  } catch (error) {
    console.error('Error obteniendo estadísticas:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

// Servir el frontend
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'frontend.html'));
});

// Manejo de rutas no encontradas
app.use('*', (req, res) => {
  res.status(404).json({ 
    error: 'Ruta no encontrada' 
  });
});

// Iniciar servidor HTTP
const httpServer = http.createServer(app);
httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Servidor HTTP ejecutándose en http://localhost:${PORT}`);
  console.log(`📊 API HTTP disponible en http://localhost:${PORT}/api/`);
});

// Intentar iniciar servidor HTTPS si hay certificados disponibles
try {
  // Buscar certificados SSL comunes
  const sslPaths = [
    '/etc/letsencrypt/live/agubot.ddns.net/',
    '/etc/ssl/certs/agubot.ddns.net/',
    '/var/www/ssl/'
  ];
  
  let sslOptions = null;
  
  for (const sslPath of sslPaths) {
    try {
      if (fs.existsSync(`${sslPath}privkey.pem`) && fs.existsSync(`${sslPath}fullchain.pem`)) {
        sslOptions = {
          key: fs.readFileSync(`${sslPath}privkey.pem`),
          cert: fs.readFileSync(`${sslPath}fullchain.pem`)
        };
        console.log(`🔒 Certificados SSL encontrados en: ${sslPath}`);
        break;
      }
    } catch (e) {
      // Continuar buscando
    }
  }
  
  if (sslOptions) {
    const httpsServer = https.createServer(sslOptions, app);
    httpsServer.listen(HTTPS_PORT, '0.0.0.0', () => {
      console.log(`🔒 Servidor HTTPS ejecutándose en https://localhost:${HTTPS_PORT}`);
      console.log(`🌐 API HTTPS disponible en https://agubot.ddns.net:${HTTPS_PORT}/api/`);
    });
  } else {
    console.log(`⚠️  No se encontraron certificados SSL, solo HTTP disponible`);
  }
} catch (error) {
  console.log(`⚠️  Error configurando HTTPS: ${error.message}`);
}

// Manejo de cierre limpio
process.on('SIGINT', async () => {
  console.log('\n🔄 Cerrando servidor...');
  await db.close();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\n🔄 Cerrando servidor...');
  await db.close();
  process.exit(0);
});

module.exports = app;