import mongoose from 'mongoose';

const adminSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true
  },
  passwordHash: {
    type: String,
    required: true
  },
  role: {
    type: String,
    default: 'admin'
  },
  adminRole: {
    type: String,
    enum: ['super_admin', 'admin'],
    default: 'super_admin'
  },
  permissions: {
    type: [String],
    default: []
  },
  isActive: {
    type: Boolean,
    default: true
  },
  name: {
    type: String,
    required: true
  },
  lastLoginAt: {
    type: Date
  }
}, { timestamps: true });

export default mongoose.model('Admin', adminSchema);
