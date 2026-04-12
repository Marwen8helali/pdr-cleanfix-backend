const Quote       = require('../models/Quote');
const Appointment = require('../models/Appointment');
const { signToken } = require('../middleware/auth');

// POST /api/admin/login
async function login(req, res) {
  const { username, password } = req.body;
  const validUser = process.env.ADMIN_USERNAME || 'admin';
  const validPass = process.env.ADMIN_PASSWORD || 'pdr2024';

  if (username !== validUser || password !== validPass) {
    return res.status(401).json({ error: 'Identifiants incorrects' });
  }

  const token = signToken({ username, role: 'admin' });
  res.json({ token, username });
}

// GET /api/admin/stats
async function getStats(req, res) {
  try {
    const now   = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekAgo = new Date(today); weekAgo.setDate(weekAgo.getDate() - 6);

    const [
      totalQuotes,
      totalAppointments,
      todayAppointments,
      pendingAppointments,
      confirmedAppointments,
      recentQuotes,
      weeklyQuotes,
      weeklyAppointments,
    ] = await Promise.all([
      Quote.countDocuments(),
      Appointment.countDocuments(),
      Appointment.countDocuments({
        date: today.toISOString().slice(0, 10),
        status: { $ne: 'cancelled' },
      }),
      Appointment.countDocuments({ status: 'pending' }),
      Appointment.countDocuments({ status: 'confirmed' }),
      Quote.find().sort({ createdAt: -1 }).limit(5).select('carBrand carModel contactName aiResult createdAt'),
      Quote.aggregate([
        { $match: { createdAt: { $gte: weekAgo } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      Appointment.aggregate([
        { $match: { createdAt: { $gte: weekAgo } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
    ]);

    // Estimated revenue from AI results
    const revenueAgg = await Quote.aggregate([
      { $match: { 'aiResult.estimated_price_tnd': { $exists: true } } },
      { $group: { _id: null, total: { $sum: '$aiResult.estimated_price_tnd' } } },
    ]);
    const estimatedRevenue = revenueAgg[0]?.total || 0;

    res.json({
      totalQuotes,
      totalAppointments,
      todayAppointments,
      pendingAppointments,
      confirmedAppointments,
      estimatedRevenue,
      recentQuotes,
      weeklyQuotes,
      weeklyAppointments,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// GET /api/admin/quotes
async function getQuotes(req, res) {
  try {
    const page  = parseInt(req.query.page)  || 1;
    const limit = parseInt(req.query.limit) || 20;
    const [quotes, total] = await Promise.all([
      Quote.find().sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      Quote.countDocuments(),
    ]);
    res.json({ quotes, total, page, pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// GET /api/admin/appointments
async function getAppointments(req, res) {
  try {
    const page   = parseInt(req.query.page)   || 1;
    const limit  = parseInt(req.query.limit)  || 20;
    const status = req.query.status;
    const filter = status ? { status } : {};
    const [appointments, total] = await Promise.all([
      Appointment.find(filter).sort({ date: 1, timeSlot: 1 }).skip((page - 1) * limit).limit(limit),
      Appointment.countDocuments(filter),
    ]);
    res.json({ appointments, total, page, pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// PATCH /api/admin/appointments/:id/status
async function updateAppointmentStatus(req, res) {
  try {
    const { status } = req.body;
    if (!['pending', 'confirmed', 'cancelled'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    const appt = await Appointment.findByIdAndUpdate(req.params.id, { status }, { new: true });
    if (!appt) return res.status(404).json({ error: 'Not found' });
    res.json(appt);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// DELETE /api/admin/appointments/:id
async function deleteAppointment(req, res) {
  try {
    await Appointment.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

module.exports = { login, getStats, getQuotes, getAppointments, updateAppointmentStatus, deleteAppointment };
