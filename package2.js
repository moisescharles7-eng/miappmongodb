// ======================================================================================
// Miniaplicacion utilizando Node.js, Express y Mongoose (el ODM estándar para MongoDB).
// ======================================================================================
//
//   1. Selecciona un bloque completo (entre comentarios "---").
//   2. Click derecho → "Run Selected Lines From Playground".
//   3. El resultado aparece en el panel grande de la derecha.
// find() NO ejecuta nada. Solo crea el cursor. Cuando pides
// next(), ahí sí se ejecuta y trae documentos.

// models/Package.js
const mongoose = require('mongoose');

const packageSchema = new mongoose.Schema({
  nombre: { type: String, required: true },
  destino: { type: String, required: true },
  descripcion: { type: String, required: true },
  precioBase: { type: Number, required: true },
  duracionDias: { type: Number, required: true },
  // Opciones para que el usuario personalice
  hotelesDisponibles: [
    {
      nombreHotel: String,
      categoria: String, // Ejs: 3 estrellas, 5 estrellas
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

module.exports = mongoose.model('Package', packageSchema);

