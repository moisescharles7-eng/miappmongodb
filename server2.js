// ======================================================================================
// Miniaplicacion utilizando Node.js, Express y Mongoose (el ODM estándar para MongoDB).
// ======================================================================================
//
//2. El Servidor y las Rutas (API)
//Este script de Express se conecta a MongoDB, siembra unos datos de ejemplo si la base 
//de datos está vacía, y expone los endpoints para ver el catálogo y calcular el precio 
//personalizado.
//   
//   
//   


const express = require('express');
const mongoose = require('mongoose');

const app = express();
app.use(express.json());

// ==========================================
// 1. CONFIGURACIÓN DE CONEXIÓN (DOCKER)
// ==========================================
// Si existe la variable de entorno MONGO_URI (inyectada por docker-compose), la usa.
// Si no, intenta conectar al contenedor 'mongodb'.
const MONGO_URI = process.env.MONGO_URI || 'mongodb://mongodb:27017/agencia_viajes';

mongoose.connect(MONGO_URI)
  .then(() => console.log('¡Conectado exitosamente a MongoDB dentro de Docker!'))
  .catch(err => console.error('Error de conexión a MongoDB en Docker:', err));


// ==========================================
// 2. DEFINICIÓN DEL MODELO (Mongoose)
// ==========================================
const packageSchema = new mongoose.Schema({
  nombre: { type: String, required: true },
  destino: { type: String, required: true },
  descripcion: { type: String, required: true },
  precioBase: { type: Number, required: true },
  duracionDias: { type: Number, required: true },
  hotelesDisponibles: [
    {
      nombreHotel: String,
      categoria: String,
      precioExtraPorNoche: Number
    }
  ],
  actividadesExtra: [
    {
      nombreActividad: String,
      descripcion: String,
      precioPersona: Number
    }
  ],
  imagenUrl: String
});

const Package = mongoose.model('Package', packageSchema);


// ==========================================
// 3. SEEDER (Inserción automática de datos)
// ==========================================
async function seedDatabase() {
  try {
    const count = await Package.countDocuments();
    if (count === 0) {
      await Package.create([
        {
          nombre: "Aventura en Japón",
          destino: "Tokio y Kioto",
          descripcion: "Descubre la mezcla perfecta entre lo ancestral y lo futurista.",
          precioBase: 1500,
          duracionDias: 7,
          hotelesDisponibles: [
            { nombreHotel: "Capsule Hotel Shinjuku", categoria: "Económico", precioExtraPorNoche: 0 },
            { nombreHotel: "Kyoto Grand Palace", categoria: "Lujo", precioExtraPorNoche: 80 }
          ],
          actividadesExtra: [
            { nombreActividad: "Tour de Sushi con Chef Estrella", descripcion: "Aprende y cena", precioPersona: 120 },
            { nombreActividad: "Entrada a Tokyo Disneyland", descripcion: "Pase de un día completo", precioPersona: 75 }
          ],
          imagenUrl: "https://ejemplo.com/tokio.jpg"
        },
        {
          nombre: "Relax en el Caribe",
          destino: "Cancún, México",
          descripcion: "Playas de arena blanca y arrecifes de coral te esperan.",
          precioBase: 900,
          duracionDias: 5,
          hotelesDisponibles: [
            { nombreHotel: "Hostal Playa Tortuga", categoria: "Económico", precioExtraPorNoche: 0 },
            { nombreHotel: "Resort All-Inclusive Paraíso", categoria: "Premium", precioExtraPorNoche: 150 }
          ],
          actividadesExtra: [
            { nombreActividad: "Excursión a Chichén Itzá", descripcion: "Tour arqueológico con guía", precioPersona: 90 },
            { nombreActividad: "Buceo en Cenotes", descripcion: "Incluye equipo y transporte", precioPersona: 110 }
          ],
          imagenUrl: "https://ejemplo.com/cancun.jpg"
        }
      ]);
      console.log("-> Base de datos inicializada con paquetes de ejemplo.");
    }
  } catch (error) {
    console.error("Error al sembrar la base de datos:", error);
  }
}

// Ejecutar el seeder justo después de conectar
mongoose.connection.once('open', () => {
  seedDatabase();
});


// ==========================================
// 4. RUTAS DE LA API
// ==========================================

// Endpoint 1: Obtener el catálogo completo
app.get('/api/paquetes', async (req, res) => {
  try {
    const paquetes = await Package.find();
    res.json(paquetes);
  } catch (error) {
    res.status(500).json({ mensaje: "Error al obtener el catálogo", error });
  }
});

// Endpoint 2: Cotizar un paquete personalizado
app.post('/api/cotizar', async (req, res) => {
  const { paqueteId, hotelSeleccionado, actividadesSeleccionadasNombres } = req.body;

  try {
    const paquete = await Package.findById(paqueteId);
    if (!paquete) return res.status(404).json({ mensaje: "Paquete no encontrado" });

    let precioTotal = paquete.precioBase;
    let desglose = [];

    // Calcular costo de hotel seleccionado
    const hotel = paquete.hotelesDisponibles.find(h => h.nombreHotel === hotelSeleccionado);
    if (hotel && hotel.precioExtraPorNoche > 0) {
      const extraHotel = hotel.precioExtraPorNoche * paquete.duracionDias;
      precioTotal += extraHotel;
      desglose.push({ concepto: `Upgrade de Hotel: ${hotel.nombreHotel}`, costo: extraHotel });
    }

    // Calcular costo de actividades seleccionadas
    if (actividadesSeleccionadasNombres && Array.isArray(actividadesSeleccionadasNombres)) {
      actividadesSeleccionadasNombres.forEach(actNombre => {
        const actividad = paquete.actividadesExtra.find(a => a.nombreActividad === actNombre);
        if (actividad) {
          precioTotal += actividad.precioPersona;
          desglose.push({ concepto: `Actividad: ${actividad.nombreActividad}`, costo: actividad.precioPersona });
        }
      });
    }

    res.json({
      paquete: paquete.nombre,
      destino: paquete.destino,
      precioBase: paquete.precioBase,
      desglose: desglose,
      precioTotalFinal: precioTotal
    });

  } catch (error) {
    res.status(500).json({ mensaje: "Error al calcular la cotización", error });
  }
});


// ==========================================
// 5. ARRANQUE DEL SERVIDOR
// ==========================================
const PORT = 3000;
app.listen(PORT, () => console.log(`Servidor de Viajes corriendo en puerto ${PORT}`));

