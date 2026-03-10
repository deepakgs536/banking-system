const mongoose = require('mongoose');
const { AccountModel } = require('./models/Schemas');
const connectDB = require('./utils/db');

async function debugRaw() {
    await connectDB();
    const rawAccount = await AccountModel.findOne({}).lean();
    console.log("RAW:");
    console.log(JSON.stringify(rawAccount, null, 2));
    mongoose.connection.close();
}

debugRaw().catch(console.error);
