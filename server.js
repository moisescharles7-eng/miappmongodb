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
// CONEXIÓN A MONGO (CONFIGURACIÓN DOCKER)
// ==========================================
const MONGO_URI = process.env.MONGO_URI || 'mongodb://admin:supersecretpassword@mongodb:27017/agencia_viajes?authSource=admin';

mongoose.connect(MONGO_URI)
  .then(() => console.log('¡Conectado a MongoDB con funcionalidades ampliadas!'))
  .catch(err => console.error('Error de conexión:', err));

// ==========================================
// MODELOS DE DATOS (Mongoose)
// ==========================================

// 1. Modelo de Paquetes (Catálogo)
const packageSchema = new mongoose.Schema({
  nombre: String,
  destino: String,
  descripcion: String,
  precioBase: Number,
  duracionDias: Number,
  hotelesDisponibles: [{ nombreHotel: String, categoria: String, precioExtraPorNoche: Number }],
  actividadesExtra: [{ nombreActividad: String, precioPersona: Number }]
});
const Package = mongoose.model('Package', packageSchema);

// 2. Modelo de Clientes
const customerSchema = new mongoose.Schema({
  nombre: String,
  email: String
});
const Customer = mongoose.model('Customer', customerSchema);

// 3. Modelo de Reservas (Guarda la personalización y el resumen de precios)
const bookingSchema = new mongoose.Schema({
  clienteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
  paqueteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Package', required: true },
  fechaReserva: { type: Date, default: Date.now },
  // Datos personalizados por el cliente para esta reserva específica
  hotelSeleccionado: String,
  actividadesSeleccionadas: [String],
  // Resumen financiero históricoizado
  desglosePrecios: [
    { concepto: String, costo: Number }
  ],
  precioTotalFinal: Number
});
const Booking = mongoose.model('Booking', bookingSchema);


// ==========================================
// SEEDER (Inicialización de datos de prueba)
// ==========================================
async function seedDatabase() {
  const countPkg = await Package.countDocuments();
  if (countPkg === 0) {
    // Crear Paquetes
    const pkg1 = await Package.create({
      nombre: "Aventura en Japón", destino: "Tokio", descripcion: "Descubre Japón.", precioBase: 1500, duracionDias: 7,
      hotelesDisponibles: [
        { nombreHotel: "Capsule Hotel", categoria: "Económico", precioExtraPorNoche: 0 },
        { nombreHotel: "Kyoto Palace", categoria: "Lujo", precioExtraPorNoche: 80 }
      ],
      actividadesExtra: [
        { nombreActividad: "Tour de Sushi", precioPersona: 120 },
        { nombreActividad: "Disneyland Tokio", precioPersona: 75 }
      ]
    });

    // Crear un Cliente Fijo para las pruebas
    const cliente = await Customer.create({
      nombre: "Juan Pérez",
      email: "juan.perez@email.com"
    });

    // Crear una reserva antigua para simular el histórico de este cliente
    await Booking.create({
      clienteId: cliente._id,
      paqueteId: pkg1._id,
      hotelSeleccionado: "Capsule Hotel",
      actividadesSeleccionadas: ["Tour de Sushi"],
      desglosePrecios: [
        { concepto: "Precio Base: Aventura en Japón", costo: 1500 },
        { concepto: "Actividad: Tour de Sushi", costo: 120 }
      ],
      precioTotalFinal: 1620
    });

    console.log("-> Datos inicializados. Cliente de prueba ID:", cliente._id.toString());
  }
}
mongoose.connection.once('open', seedDatabase);


// ==========================================
// RUTAS DE LA API (Requerimientos A, B, C, D)
// ==========================================

// (A) REQUERIMIENTO: Catálogo de Paquetes
app.get('/api/paquetes', async (req, res) => {
  try {
    const paquetes = await Package.find();
    res.json(paquetes);
  } catch (error) {
    res.status(500).json({ mensaje: "Error al obtener el catálogo", error });
  }
});

// (B) REQUERIMIENTO: Personalización de un paquete (Simulación/Cotización previa)
app.post('/api/paquetes/personalizar', async (req, res) => {
  const { paqueteId, hotelSeleccionado, actividadesSeleccionadas } = req.body;
  try {
    const paquete = await Package.findById(paqueteId);
    if (!paquete) return res.status(404).json({ mensaje: "Paquete no encontrado" });

    let precioTotal = paquete.precioBase;
    let desglose = [{ concepto: `Precio Base: ${paquete.nombre}`, costo: paquete.precioBase }];

    // Cambiar hotel e incrementar precio
    const hotel = paquete.hotelesDisponibles.find(h => h.nombreHotel === hotelSeleccionado);
    if (hotel && hotel.precioExtraPorNoche > 0) {
      const costoHotel = hotel.precioExtraPorNoche * paquete.duracionDias;
      precioTotal += costoHotel;
      desglose.push({ concepto: `Upgrade Hotel: ${hotel.nombreHotel}`, costo: costoHotel });
    }

    // Agregar actividades
    if (actividadesSeleccionadas && Array.isArray(actividadesSeleccionadas)) {
      actividadesSeleccionadas.forEach(actNombre => {
        const act = paquete.actividadesExtra.find(a => a.nombreActividad === actNombre);
        if (act) {
          precioTotal += act.precioPersona;
          desglose.push({ concepto: `Actividad: ${act.nombreActividad}`, costo: act.precioPersona });
        }
      });
    }

    res.json({ paquete: paquete.nombre, desglose, precioTotalFinal: precioTotal });
  } catch (error) {
    res.status(500).json({ mensaje: "Error al personalizar", error });
  }
});

// (C) REQUERIMIENTO: Crear Reserva con Resumen de Precios
app.post('/api/reservas', async (req, res) => {
  const { clienteId, paqueteId, hotelSeleccionado, actividadesSeleccionadas } = req.body;
  try {
    const paquete = await Package.findById(paqueteId);
    if (!paquete) return res.status(404).json({ mensaje: "Paquete no encontrado" });

    // Calculamos el resumen de precios real antes de guardar
    let precioTotal = paquete.precioBase;
    let desglose = [{ concepto: `Precio Base: ${paquete.nombre}`, costo: paquete.precioBase }];

    const hotel = paquete.hotelesDisponibles.find(h => h.nombreHotel === hotelSeleccionado);
    if (hotel && hotel.precioExtraPorNoche > 0) {
      const costoHotel = hotel.precioExtraPorNoche * paquete.duracionDias;
      precioTotal += costoHotel;
      desglose.push({ concepto: `Upgrade Hotel: ${hotel.nombreHotel}`, costo: costoHotel });
    }

    if (actividadesSeleccionadas) {
      actividadesSeleccionadas.forEach(actNombre => {
        const act = paquete.actividadesExtra.find(a => a.nombreActividad === actNombre);
        if (act) {
          precioTotal += act.precioPersona;
          desglose.push({ concepto: `Actividad: ${act.nombreActividad}`, costo: act.precioPersona });
        }
      });
    }

    // Guardamos la reserva en la base de datos de MongoDB
    const nuevaReserva = await Booking.create({
      clienteId,
      paqueteId,
      hotelSeleccionado,
      actividadesSeleccionadas,
      desglosePrecios: desglose,
      precioTotalFinal: precioTotal
    });

    res.status(201).json({ mensaje: "¡Reserva realizada con éxito!", resumen: nuevaReserva });
  } catch (error) {
    res.status(500).json({ mensaje: "Error al procesar la reserva", error });
  }
});

// (D) REQUERIMIENTO: Histórico del Cliente
app.get('/api/clientes/:clienteId/historico', async (req, res) => {
  const { clienteId } = req.params;
  try {
    // Buscamos todas las reservas de ese cliente y traemos la información del paquete usando 'populate'
    const historial = await Booking.find({ clienteId })
      .populate('paqueteId', 'nombre destino')
      .sort({ fechaReserva: -1 }); // Mostrar las más recientes primero

    res.json({
      clienteId,
      totalReservasRealizadas: historial.length,
      compras: historial
    });
  } catch (error) {
    res.status(500).json({ mensaje: "Error al obtener el histórico", error });
  }
});

const PORT = 3000;
app.listen(PORT, () => console.log(`Servidor de Viajes ampliado corriendo en puerto ${PORT}`));
