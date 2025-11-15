const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Ruta de la base de datos
const DB_PATH = path.join(__dirname, 'gimnasia.db');

class Database {
  constructor() {
    this.db = null;
    this.init();
  }

  // Inicializar la base de datos
  init() {
    this.db = new sqlite3.Database(DB_PATH, (err) => {
      if (err) {
        console.error('❌ Error conectando a SQLite:', err.message);
      } else {
        console.log('✅ Conectado a la base de datos SQLite');
        this.createTables();
      }
    });
  }

  // Crear las tablas necesarias
  createTables() {
    const createUsersTable = `
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `;

    const createWorkoutsTable = `
      CREATE TABLE IF NOT EXISTS workouts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        exercise TEXT NOT NULL,
        sets INTEGER DEFAULT 1,
        reps INTEGER DEFAULT 1,
        weight REAL DEFAULT 0,
        notes TEXT,
        date DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users (id)
      )
    `;

    const createUserStatsTable = `
      CREATE TABLE IF NOT EXISTS user_stats (
        user_id INTEGER PRIMARY KEY,
        total_workouts INTEGER DEFAULT 0,
        total_time INTEGER DEFAULT 0,
        favorite_exercise TEXT,
        last_workout_date DATETIME,
        FOREIGN KEY (user_id) REFERENCES users (id)
      )
    `;

    // Ejecutar creación de tablas
    this.db.serialize(() => {
      this.db.run(createUsersTable, (err) => {
        if (err) console.error('❌ Error creando tabla users:', err.message);
        else console.log('✅ Tabla users creada/verificada');
      });

      this.db.run(createWorkoutsTable, (err) => {
        if (err) console.error('❌ Error creando tabla workouts:', err.message);
        else console.log('✅ Tabla workouts creada/verificada');
      });

      this.db.run(createUserStatsTable, (err) => {
        if (err) console.error('❌ Error creando tabla user_stats:', err.message);
        else console.log('✅ Tabla user_stats creada/verificada');
      });
    });
  }

  // ===== MÉTODOS PARA USUARIOS =====

  // Crear usuario
  createUser(userData) {
    return new Promise((resolve, reject) => {
      const { name, email, password } = userData;
      const sql = 'INSERT INTO users (name, email, password) VALUES (?, ?, ?)';
      
      this.db.run(sql, [name, email, password], (err) => {
        if (err) {
          reject(err);
        } else {
          // Obtener el ID del usuario recién creado
          this.db.get('SELECT last_insert_rowid() as id', [], (err, row) => {
            if (err) {
              reject(err);
            } else {
              const userId = row.id;
              
              // Crear estadísticas iniciales para el usuario
              const statsSQL = 'INSERT INTO user_stats (user_id) VALUES (?)';
              this.db.run(statsSQL, [userId], (err) => {
                if (err) {
                  console.error('Error creando estadísticas iniciales:', err);
                }
                
                resolve({
                  id: userId,
                  name,
                  email,
                  created_at: new Date().toISOString()
                });
              });
            }
          });
        }
      });
    });
  }

  // Buscar usuario por email
  findUserByEmail(email) {
    return new Promise((resolve, reject) => {
      const sql = 'SELECT * FROM users WHERE email = ?';
      this.db.get(sql, [email], (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row);
        }
      });
    });
  }

  // Buscar usuario por ID
  findUserById(id) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT u.*, s.total_workouts, s.total_time, s.favorite_exercise, s.last_workout_date
        FROM users u
        LEFT JOIN user_stats s ON u.id = s.user_id
        WHERE u.id = ?
      `;
      this.db.get(sql, [id], (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row);
        }
      });
    });
  }

  // Contar usuarios totales
  countUsers() {
    return new Promise((resolve, reject) => {
      const sql = 'SELECT COUNT(*) as count FROM users';
      this.db.get(sql, [], (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row.count);
        }
      });
    });
  }

  // ===== MÉTODOS PARA ENTRENAMIENTOS =====

  // Crear entrenamiento
  createWorkout(workoutData) {
    return new Promise((resolve, reject) => {
      const { user_id, exercise, sets, reps, weight, notes } = workoutData;
      const sql = `
        INSERT INTO workouts (user_id, exercise, sets, reps, weight, notes) 
        VALUES (?, ?, ?, ?, ?, ?)
      `;
      
      this.db.run(sql, [user_id, exercise, sets, reps, weight, notes], (err) => {
        if (err) {
          reject(err);
        } else {
          // Obtener el ID del entrenamiento recién creado
          this.db.get('SELECT last_insert_rowid() as id', [], (err, row) => {
            if (err) {
              reject(err);
            } else {
              const workoutId = row.id;
              
              // Actualizar estadísticas del usuario
              const updateStatsSQL = `
                UPDATE user_stats 
                SET total_workouts = total_workouts + 1,
                    last_workout_date = CURRENT_TIMESTAMP
                WHERE user_id = ?
              `;
              this.db.run(updateStatsSQL, [user_id], (err) => {
                if (err) {
                  console.error('Error actualizando estadísticas:', err);
                }
              });
              
              resolve({
                id: workoutId,
                user_id,
                exercise,
                sets,
                reps,
                weight,
                notes,
                date: new Date().toISOString()
              });
            }
          });
        }
      });
    });
  }

  // Obtener entrenamientos de un usuario
  getUserWorkouts(userId) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT * FROM workouts 
        WHERE user_id = ? 
        ORDER BY date DESC
      `;
      this.db.all(sql, [userId], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }

  // Contar entrenamientos totales
  countWorkouts() {
    return new Promise((resolve, reject) => {
      const sql = 'SELECT COUNT(*) as count FROM workouts';
      this.db.get(sql, [], (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row.count);
        }
      });
    });
  }

  // ===== MÉTODOS PARA ESTADÍSTICAS =====

  // Obtener estadísticas generales
  getGeneralStats() {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT 
          (SELECT COUNT(*) FROM users) as total_users,
          (SELECT COUNT(*) FROM workouts) as total_workouts,
          (SELECT COUNT(DISTINCT user_id) FROM workouts WHERE DATE(date) = DATE('now')) as active_today,
          (SELECT exercise FROM workouts GROUP BY exercise ORDER BY COUNT(*) DESC LIMIT 1) as popular_exercise
      `;
      this.db.get(sql, [], (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row);
        }
      });
    });
  }

  // Cerrar conexión
  close() {
    return new Promise((resolve) => {
      this.db.close((err) => {
        if (err) {
          console.error('❌ Error cerrando base de datos:', err.message);
        } else {
          console.log('✅ Conexión a base de datos cerrada');
        }
        resolve();
      });
    });
  }
}

module.exports = Database;