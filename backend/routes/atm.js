const express = require('express');
const Account = require('../models/Account');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// Apply auth middleware to all ATM routes
router.use(authMiddleware);

// helper function to get account safely based on JWT
const getAuthenticatedAccount = async (req, res) => {
    const account = await Account.findByAccountNumber(req.user.accountNumber);
    if (!account) {
        res.status(404).json({ error: 'Account not found.' });
        return null;
    }
    return account;
};

router.get('/balance', async (req, res) => {
    try {
        const account = await getAuthenticatedAccount(req, res);
        if (!account) return;

        res.json({ balance: account.balance });
    } catch (error) {
        res.status(500).json({ error: 'Internal server error.' });
    }
});

router.post('/deposit', async (req, res) => {
    try {
        const { amount } = req.body;

        // Strict input validation
        const parsedAmount = Number(amount);
        if (!Number.isInteger(parsedAmount) || parsedAmount <= 0) {
            return res.status(400).json({ error: 'Deposit amount must be a positive integer.' });
        }

        const account = await getAuthenticatedAccount(req, res);
        if (!account) return;

        const newBalance = await account.deposit(parsedAmount);
        res.json({ message: 'Deposit successful', balance: newBalance });
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

router.post('/withdraw', async (req, res) => {
    try {
        const { amount } = req.body;

        // Strict input validation
        const parsedAmount = Number(amount);
        if (!Number.isInteger(parsedAmount) || parsedAmount <= 0) {
            return res.status(400).json({ error: 'Withdrawal amount must be a positive integer.' });
        }

        const account = await getAuthenticatedAccount(req, res);
        if (!account) return;

        try {
            const newBalance = await account.withdraw(parsedAmount);
            res.json({ message: 'Withdrawal successful', balance: newBalance });
        } catch (err) {
            // Catch specific insufficient funds error
            if (err.message === 'Insufficient balance.') {
                return res.status(400).json({ error: err.message });
            }
            throw err;
        }
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

router.post('/transfer', async (req, res) => {
    try {
        const { amount, recipientAccount } = req.body;

        const parsedAmount = Number(amount);
        if (!Number.isInteger(parsedAmount) || parsedAmount <= 0) {
            return res.status(400).json({ error: 'Transfer amount must be a positive integer.' });
        }
        if (!recipientAccount) {
            return res.status(400).json({ error: 'Recipient account number is required.' });
        }

        const account = await getAuthenticatedAccount(req, res);
        if (!account) return;

        try {
            const newBalance = await account.transfer(parsedAmount, recipientAccount);
            res.json({ message: 'Transfer successful', balance: newBalance });
        } catch (err) {
            if (err.message === 'Insufficient balance.' || err.message === 'Recipient account not found' || err.message === 'Cannot transfer to the same account.') {
                return res.status(400).json({ error: err.message });
            }
            throw err;
        }
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

router.post('/paybill', async (req, res) => {
    try {
        const { amount, biller } = req.body;

        const parsedAmount = Number(amount);
        if (!Number.isInteger(parsedAmount) || parsedAmount <= 0) {
            return res.status(400).json({ error: 'Payment amount must be a positive integer.' });
        }
        if (!biller) {
            return res.status(400).json({ error: 'Biller name is required.' });
        }

        const account = await getAuthenticatedAccount(req, res);
        if (!account) return;

        try {
            const newBalance = await account.payBill(parsedAmount, biller);
            res.json({ message: 'Bill payment successful', balance: newBalance });
        } catch (err) {
            if (err.message === 'Insufficient balance.') {
                return res.status(400).json({ error: err.message });
            }
            throw err;
        }
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

router.get('/transactions', async (req, res) => {
    try {
        const account = await getAuthenticatedAccount(req, res);
        if (!account) return;

        const transactions = await account.getTransactions();
        res.json({ transactions });
    } catch (error) {
        res.status(500).json({ error: 'Internal server error.' });
    }
});

module.exports = router;
