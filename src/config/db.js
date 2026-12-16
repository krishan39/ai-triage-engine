const mysql = require('mysql2/promise');
const mongoose = require('mongoose');
const Redis = require('ioredis');

// 1. MySQL Connection Pool (Quotas, API Keys & Audit Logs)
const mysqlPool = mysql.createPool({
  host: process.env.MYSQL_HOST,
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD,
  database: process.env.MYSQL_DATABASE,
  waitForConnections: true,
  allowPublicKeyRetrieval:true,
  connectionLimit: 10,
});

// 2. MongoDB Connection (Document Chunks & Vectors)
async function connectMongo() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('✅ Connected to MongoDB Atlas');
}

// 3. Redis Connection (BullMQ requires maxRetriesPerRequest: null)
const redisConnection = new Redis({
  host: process.env.REDIS_HOST,
  port: process.env.REDIS_PORT,
  maxRetriesPerRequest: null,
});

module.exports = { mysqlPool, connectMongo, redisConnection };
