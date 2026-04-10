const express = require('express');
const router  = express.Router();
const { getSlots, createAppointment, getAllAppointments, updateStatus } = require('../controllers/appointmentController');

router.get('/slots',      getSlots);
router.get('/',           getAllAppointments);
router.post('/',          createAppointment);
router.patch('/:id/status', updateStatus);

module.exports = router;
