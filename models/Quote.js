const mongoose = require('mongoose');

const quoteSchema = new mongoose.Schema(
  {
    images: {
      type: [String],
      required: true,
    },
    carBrand: {
      type: String,
      required: true,
      trim: true,
    },
    carModel: {
      type: String,
      required: true,
      trim: true,
    },
    year: {
      type: String,
      required: false,
      trim: true,
      default: '',
    },
    damageDescription: {
      type: String,
      trim: true,
      default: '',
    },
    aiResult: {
      type: Object,
      default: null,
    },
    contactName: { type: String, trim: true, default: '' },
    contactMethod: { type: String, enum: ['whatsapp', 'email', ''], default: '' },
    contactValue: { type: String, trim: true, default: '' },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Quote', quoteSchema);
