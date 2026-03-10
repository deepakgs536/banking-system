const mongoose = require('mongoose');
const { AccountModel } = require('./models/Schemas');
const connectDB = require('./utils/db');

async function testFetch() {
    await connectDB();
    try {
        console.log("Fetching account...");
        // This will trigger mongoose-field-encryption decryption hook
        const acc = await AccountModel.findOne({ accountNumber: '123456789' });
        console.log("Success! Decrypted balance:", acc.balance);
    } catch (e) {
        console.error("Fetch failed:", e);
    }
    mongoose.connection.close();
}

testFetch();
