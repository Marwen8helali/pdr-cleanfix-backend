const Appointment = require('../models/Appointment');
const { sendAppointmentConfirmation } = require('../services/emailService');

const ALL_SLOTS = ['08:00','09:00','10:00','11:00','12:00','13:00','14:00','15:00','16:00','17:00'];

// GET /api/appointments/slots?date=YYYY-MM-DD
async function getSlots(req, res) {
  try {
    const { date } = req.query;
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ error: 'Invalid date format. Use YYYY-MM-DD.' });
    }

    const booked = await Appointment.find({ date, status: { $ne: 'cancelled' } }).select('timeSlot');
    const bookedSet = new Set(booked.map((a) => a.timeSlot));

    const slots = ALL_SLOTS.map((time) => ({ time, available: !bookedSet.has(time) }));
    res.json({ slots });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// POST /api/appointments
async function createAppointment(req, res) {
  try {
    const { service, date, timeSlot, clientName, contactMethod, contactValue, notes } = req.body;

    if (!service || !date || !timeSlot || !clientName || !contactMethod || !contactValue) {
      return res.status(400).json({ error: 'Missing required fields.' });
    }

    // Check slot not already taken
    const conflict = await Appointment.findOne({ date, timeSlot, status: { $ne: 'cancelled' } });
    if (conflict) {
      return res.status(409).json({ error: 'slot_taken', message: 'Ce créneau est déjà réservé. Veuillez en choisir un autre.' });
    }

    const confirmationNumber = `PDR-${Date.now().toString(36).toUpperCase()}`;

    const appointment = await Appointment.create({
      confirmationNumber,
      service,
      date,
      timeSlot,
      clientName,
      contactMethod,
      contactValue,
      notes: notes || '',
    });

    // Fire-and-forget notification
    sendAppointmentConfirmation(appointment).catch((err) =>
      console.error('[email] appointment notification failed:', err.message)
    );

    res.status(201).json(appointment);
  } catch (err) {
    console.error('createAppointment error:', err.message);
    res.status(500).json({ error: err.message });
  }
}

// GET /api/appointments  (admin — all appointments)
async function getAllAppointments(_req, res) {
  try {
    const list = await Appointment.find().sort({ date: 1, timeSlot: 1 });
    res.json(list);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// PATCH /api/appointments/:id/status
async function updateStatus(req, res) {
  try {
    const { status } = req.body;
    if (!['pending', 'confirmed', 'cancelled'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status.' });
    }
    const appt = await Appointment.findByIdAndUpdate(req.params.id, { status }, { new: true });
    if (!appt) return res.status(404).json({ error: 'Appointment not found.' });
    res.json(appt);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

module.exports = { getSlots, createAppointment, getAllAppointments, updateStatus };
