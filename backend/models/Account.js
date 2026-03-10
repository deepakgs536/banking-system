const bcrypt = require('bcrypt');
const { AccountModel, TransactionModel, AuditLogModel } = require('./Schemas');

class Account {
    constructor(accountNumber, pinHash, balance, ownerName) {
        this.accountNumber = accountNumber;
        this.pinHash = pinHash;
        this.balance = balance;
        this.ownerName = ownerName;
    }

    static async findByAccountNumber(accountNumber) {
        const accountDoc = await AccountModel.findOne({ accountNumber });
        if (!accountDoc) return null;

        const acc = new Account(accountDoc.accountNumber, accountDoc.pinHash, accountDoc.balance, accountDoc.ownerName);
        acc.failedLoginAttempts = accountDoc.failedLoginAttempts;
        acc.lockedUntil = accountDoc.lockedUntil;
        return acc;
    }

    static async verifyPin(accountNumber, pin) {
        const account = await this.findByAccountNumber(accountNumber);
        if (!account) return false;
        return await bcrypt.compare(pin, account.pinHash);
    }

    async deposit(amount) {
        if (amount <= 0 || !Number.isInteger(amount)) {
            throw new Error('Deposit amount must be a positive integer.');
        }

        const session = await AccountModel.startSession();
        session.startTransaction();

        try {
            const accountDoc = await AccountModel.findOne({ accountNumber: this.accountNumber }).session(session);
            if (!accountDoc) throw new Error('Account not found');

            accountDoc.balance += amount;
            await accountDoc.save({ session });
            this.balance = accountDoc.balance;

            await TransactionModel.create([{
                accountNumber: this.accountNumber,
                type: 'DEPOSIT',
                amount: amount
            }], { session });

            await session.commitTransaction();
            session.endSession();

            return this.balance;
        } catch (error) {
            await session.abortTransaction();
            session.endSession();
            throw error;
        }
    }

    async withdraw(amount) {
        if (amount <= 0 || !Number.isInteger(amount)) {
            throw new Error('Withdrawal amount must be a positive integer.');
        }

        const session = await AccountModel.startSession();
        session.startTransaction();

        try {
            const accountDoc = await AccountModel.findOne({ accountNumber: this.accountNumber }).session(session);
            if (!accountDoc) throw new Error('Account not found');

            if (accountDoc.balance < amount) {
                throw new Error('Insufficient balance.');
            }

            // Daily Withdrawal Limit check
            const DAILY_LIMIT = 1000;
            const startOfDay = new Date();
            startOfDay.setHours(0, 0, 0, 0);

            // Fetch the encrypted models, mongoose-field-encryption decrypts them transparently into JS objects
            const dailyWithdrawalsData = await TransactionModel.find({
                accountNumber: this.accountNumber,
                type: 'WITHDRAWAL',
                timestamp: { $gte: startOfDay }
            }).session(session);

            // Manually sum inside node process, because MongoDB `$sum` cannot run on encrypted strings
            const dailyTotal = dailyWithdrawalsData.reduce((sum, tx) => sum + tx.amount, 0);

            if (dailyTotal + amount > DAILY_LIMIT) {
                throw new Error(`Daily withdrawal limit of $${DAILY_LIMIT} exceeded.`);
            }

            accountDoc.balance -= amount;
            await accountDoc.save({ session });
            this.balance = accountDoc.balance;

            await TransactionModel.create([{
                accountNumber: this.accountNumber,
                type: 'WITHDRAWAL',
                amount: amount
            }], { session });

            await session.commitTransaction();
            session.endSession();

            return this.balance;
        } catch (error) {
            await session.abortTransaction();
            session.endSession();
            throw error;
        }
    }

    async transfer(amount, recipientAccountNum) {
        if (amount <= 0 || !Number.isInteger(amount)) {
            throw new Error('Transfer amount must be a positive integer.');
        }

        const session = await AccountModel.startSession();
        session.startTransaction();

        try {
            const senderDoc = await AccountModel.findOne({ accountNumber: this.accountNumber }).session(session);
            const recipientDoc = await AccountModel.findOne({ accountNumber: recipientAccountNum }).session(session);

            if (!senderDoc) throw new Error('Sender account not found');
            if (!recipientDoc) throw new Error('Recipient account not found');
            if (this.accountNumber === recipientAccountNum) throw new Error('Cannot transfer to the same account.');

            if (senderDoc.balance < amount) {
                throw new Error('Insufficient balance.');
            }

            senderDoc.balance -= amount;
            recipientDoc.balance += amount;
            await senderDoc.save({ session });
            await recipientDoc.save({ session });

            this.balance = senderDoc.balance;

            const timestamp = new Date();

            await TransactionModel.create([{
                accountNumber: this.accountNumber,
                type: 'TRANSFER_OUT',
                amount: amount,
                recipient: recipientAccountNum,
                timestamp
            }], { session });

            await TransactionModel.create([{
                accountNumber: recipientAccountNum,
                type: 'TRANSFER_IN',
                amount: amount,
                sender: this.accountNumber,
                timestamp
            }], { session });

            await session.commitTransaction();
            session.endSession();

            return this.balance;
        } catch (error) {
            await session.abortTransaction();
            session.endSession();
            throw error;
        }
    }

    async payBill(amount, billerName) {
        if (amount <= 0 || !Number.isInteger(amount)) {
            throw new Error('Bill amount must be a positive integer.');
        }
        if (!billerName || billerName.trim() === '') {
            throw new Error('Valid biller name is required.');
        }

        const session = await AccountModel.startSession();
        session.startTransaction();

        try {
            const accountDoc = await AccountModel.findOne({ accountNumber: this.accountNumber }).session(session);
            if (!accountDoc) throw new Error('Account not found');

            if (accountDoc.balance < amount) {
                throw new Error('Insufficient balance.');
            }

            accountDoc.balance -= amount;
            await accountDoc.save({ session });
            this.balance = accountDoc.balance;

            await TransactionModel.create([{
                accountNumber: this.accountNumber,
                type: 'BILL_PAYMENT',
                amount: amount,
                biller: billerName
            }], { session });

            await session.commitTransaction();
            session.endSession();

            return this.balance;
        } catch (error) {
            await session.abortTransaction();
            session.endSession();
            throw error;
        }
    }

    async getTransactions() {
        const txs = await TransactionModel.find({ accountNumber: this.accountNumber }).sort({ timestamp: -1 });
        return txs;
    }

    static async create(accountNumber, rawPin, initialBalance, ownerName) {
        const exists = await AccountModel.findOne({ accountNumber });
        if (exists) {
            throw new Error('Account already exists');
        }

        const pinHash = await bcrypt.hash(rawPin, 10);
        await AccountModel.create({
            accountNumber,
            pinHash,
            balance: initialBalance,
            ownerName,
            failedLoginAttempts: 0,
            lockedUntil: null
        });

        return new Account(accountNumber, pinHash, initialBalance, ownerName);
    }

    static async logAuditEvent(type, accountNumber, description, ipAddress = 'unknown') {
        await AuditLogModel.create({
            type,
            accountNumber,
            description,
            ipAddress
        });
    }
}

module.exports = Account;
