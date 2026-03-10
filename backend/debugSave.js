const mongoose = require('mongoose');
const { AccountModel } = require('./models/Schemas');
const connectDB = require('./utils/db');

async function testSave() {
    await connectDB();
    try {
        console.log("Fetching account...");
        const accountDoc = await AccountModel.findOne({ accountNumber: '123456789' });
        console.log("Success! Decrypted balance:", accountDoc.balance);

        console.log("Attempting to save...");
        accountDoc.failedLoginAttempts = 0;
        await accountDoc.save();
        console.log("Saved successfully!");

    } catch (e) {
        console.error("Save failed:", e);
    }
    mongoose.connection.close();
}

testSave();
