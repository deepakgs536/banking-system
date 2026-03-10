const mongoose = require('mongoose');
const mongooseFieldEncryption = require('mongoose-field-encryption').fieldEncryption;

// Hardcoded 32-byte key for demo purposes.
// In production, this MUST be an environment variable.
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'NEXUS-BANKING-SECURE-KEY-32BYTES';

const accountSchema = new mongoose.Schema({
    accountNumber: { type: String, required: true, unique: true },
    pinHash: { type: String, required: true },
    balance: { type: Number, required: true, default: 0 },
    ownerName: { type: String, required: true },
    failedLoginAttempts: { type: Number, default: 0 },
    lockedUntil: { type: Date, default: null }
}, { optimisticConcurrency: true });

accountSchema.plugin(mongooseFieldEncryption, {
    fields: ['balance', 'ownerName'],
    secret: ENCRYPTION_KEY
});

const transactionSchema = new mongoose.Schema({
    accountNumber: { type: String, required: true },
    type: { type: String, required: true },
    amount: { type: Number, required: true },
    timestamp: { type: Date, default: Date.now },
    recipient: { type: String },
    sender: { type: String },
    biller: { type: String }
}, { optimisticConcurrency: true });

transactionSchema.plugin(mongooseFieldEncryption, {
    fields: ['amount', 'recipient', 'sender', 'biller'],
    secret: ENCRYPTION_KEY
});

const auditLogSchema = new mongoose.Schema({
    timestamp: { type: Date, default: Date.now },
    type: { type: String, required: true },
    accountNumber: { type: String },
    description: { type: String },
    ipAddress: { type: String }
}, { optimisticConcurrency: true });

const AccountModel = mongoose.model('Account', accountSchema);
const TransactionModel = mongoose.model('Transaction', transactionSchema);
const AuditLogModel = mongoose.model('AuditLog', auditLogSchema);

module.exports = {
    AccountModel,
    TransactionModel,
    AuditLogModel
};
