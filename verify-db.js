const Database = require('./database');

async function verificarDatos() {
  console.log('🔍 Verificando datos en SQLite...\n');
  
  const db = new Database();
  
  try {
    // Esperar a que se inicialice la base de datos
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Contar usuarios
    const userCount = await db.countUsers();
    console.log(`👥 Total usuarios: ${userCount}`);
    
    // Contar entrenamientos
    const workoutCount = await db.countWorkouts();
    console.log(`💪 Total entrenamientos: ${workoutCount}`);
    
    // Obtener estadísticas
    const stats = await db.getGeneralStats();
    console.log(`📊 Estadísticas:`, stats);
    
    console.log('\n✅ SQLite está funcionando correctamente!');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await db.close();
  }
}

verificarDatos();