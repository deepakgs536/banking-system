const express = require('express');
const Account = require('../models/Account');
const jwt = require('jsonwebtoken');

const { AccountModel } = require('../models/Schemas');

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-banking-key-for-project';
const LOCK_TIME_MINUTES = 15;
const MAX_ATTEMPTS = 5;

router.post('/login', async (req, res) => {
    try {
        const { accountNumber, pin } = req.body;

        if (!accountNumber || !pin) {
            return res.status(400).json({ error: 'Account number and PIN are required.' });
        }

        const account = await Account.findByAccountNumber(accountNumber);
        const ip = req.ip || req.connection.remoteAddress;

        if (!account) {
            // General failure so attackers don't know if account exists
            await Account.logAuditEvent('LOGIN_FAILED', accountNumber, 'Invalid account number attempted', ip);
            return res.status(401).json({ error: 'Invalid account number or PIN.' });
        }

        // 1. Check if account is locked
        if (account.lockedUntil && new Date(account.lockedUntil) > new Date()) {
            await Account.logAuditEvent('LOGIN_REJECTED_LOCKED', accountNumber, 'Login attempted on locked account', ip);
            return res.status(403).json({ error: `Account is securely locked. Try again later.` });
        }

        const isValid = await Account.verifyPin(accountNumber, String(pin));

        const accountDoc = await AccountModel.findOne({ accountNumber: account.accountNumber });

        if (!isValid) {
            // 2. Handle invalid login / Rate limiting
            let attempts = (accountDoc.failedLoginAttempts || 0) + 1;
            accountDoc.failedLoginAttempts = attempts;

            if (attempts >= MAX_ATTEMPTS) {
                const lockUntil = new Date();
                lockUntil.setMinutes(lockUntil.getMinutes() + LOCK_TIME_MINUTES);
                accountDoc.lockedUntil = lockUntil;
                await accountDoc.save();

                await Account.logAuditEvent('ACCOUNT_LOCKED', accountNumber, `Account locked due to ${MAX_ATTEMPTS} failed attempts`, ip);
                return res.status(403).json({ error: 'Too many failed attempts. Account securely locked for 15 minutes.' });
            }

            await accountDoc.save();
            await Account.logAuditEvent('LOGIN_FAILED', accountNumber, 'Invalid PIN submitted', ip);
            return res.status(401).json({ error: 'Invalid account number or PIN.' });
        }

        // 3. Successful Login - reset tracking
        accountDoc.failedLoginAttempts = 0;
        accountDoc.lockedUntil = null;
        await accountDoc.save();

        await Account.logAuditEvent('LOGIN_SUCCESS', accountNumber, 'User authenticated successfully', ip);

        // Generate short-lived JWT token
        const token = jwt.sign(
            { accountNumber: account.accountNumber, name: account.ownerName },
            JWT_SECRET,
            { expiresIn: '15m' }
        );

        res.json({
            message: 'Login successful',
            token,
            user: { accountNumber: account.accountNumber, name: account.ownerName }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Internal server error.' });
    }
});

module.exports = router;
