const mongoose = require('mongoose');

const appointmentSchema = new mongoose.Schema(
  {
    confirmationNumber: { type: String, unique: true },
    service:       { type: String, required: true },
    date:          { type: String, required: true },    // "YYYY-MM-DD"
    timeSlot:      { type: String, required: true },    // "09:00"
    clientName:    { type: String, required: true, trim: true },
    contactMethod: { type: String, enum: ['whatsapp', 'email'], required: true },
    contactValue:  { type: String, required: true, trim: true },
    notes:         { type: String, default: '' },
    status:        { type: String, enum: ['pending', 'confirmed', 'cancelled'], default: 'pending' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Appointment', appointmentSchema);
