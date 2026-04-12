const express = require('express');
const router  = express.Router();
const { requireAuth } = require('../middleware/auth');
const {
  login, getStats, getQuotes,
  getAppointments, updateAppointmentStatus, deleteAppointment,
} = require('../controllers/adminController');

router.post('/login', login);

// All routes below require JWT
router.use(requireAuth);

router.get('/stats',                        getStats);
router.get('/quotes',                       getQuotes);
router.get('/appointments',                 getAppointments);
router.patch('/appointments/:id/status',    updateAppointmentStatus);
router.delete('/appointments/:id',          deleteAppointment);

module.exports = router;
