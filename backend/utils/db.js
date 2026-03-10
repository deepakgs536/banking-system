const mongoose = require('mongoose');

const MONGO_URI = "mongodb+srv://deepakgs536_db_user:FLQrqrJno0eGGq1q@cluster0.vru5biv.mongodb.net/?appName=Cluster0";

const connectDB = async () => {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('MongoDB Connected');
  } catch (err) {
    console.error('MongoDB connection error:', err);
  }
};

module.exports = connectDB;
