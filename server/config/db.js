const mongoose = require("mongoose");
const { MONGO_URI } = require("./env");

// Connect to MongoDB using the URI from .env / environment
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(MONGO_URI || process.env.MONGO_URI);
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`MongoDB Connection Error: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
