const mongoose = require('mongoose');
const Account = require('./models/Account');
const { AccountModel, TransactionModel, AuditLogModel } = require('./models/Schemas');
const connectDB = require('./utils/db');

async function seed() {
    try {
        await connectDB();

        // Reset DB
        await AccountModel.deleteMany({});
        await TransactionModel.deleteMany({});
        await AuditLogModel.deleteMany({});

        // Create a mock user
        await Account.create('123456789', '1234', 1000, 'Test User');

        // Create a second mock user for transfer testing
        await Account.create('987654321', '1234', 500, 'Jane Doe');

        console.log('Database seeded successfully.');
        console.log('Main Account: 123456789 (PIN: 1234)');
        console.log('Target Account: 987654321 (PIN: 1234)');

        mongoose.connection.close();
    } catch (err) {
        console.error('Error seeding DB:', err);
        mongoose.connection.close();
    }
}

seed();
