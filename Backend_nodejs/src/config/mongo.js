const mongoose = require('mongoose');
const config = require('./env');

let connectPromise = null;

function maskMongoUri(uri = '') {
  try {
    return String(uri).replace(/\/\/([^:@/]+):([^@/]+)@/, '//$1:****@');
  } catch {
    return 'mongodb://***';
  }
}

/**
 * Kết nối tới cơ sở dữ liệu thứ 2: MongoDB (chuyên lưu dữ liệu RAG Chat AI).
 * Sử dụng singleton promise để tránh mở nhiều kết nối trùng lặp.
 */
async function connectMongo() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }
  if (connectPromise) {
    return connectPromise;
  }

  connectPromise = mongoose
    .connect(config.MONGO_URI, {
      dbName: config.MONGO_DB_NAME,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 20000
    })
    .then((conn) => {
      console.log(
        `[MongoDB] Kết nối thành công tới database '${config.MONGO_DB_NAME}' tại ${maskMongoUri(config.MONGO_URI)}`
      );
      return conn.connection;
    })
    .catch((err) => {
      connectPromise = null;
      console.error('[MongoDB] Lỗi kết nối MongoDB:', err.message);
      throw err;
    });

  return connectPromise;
}

function getMongoStatus() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting'
  };
  const readyState = mongoose.connection.readyState;
  return {
    engine: 'MongoDB',
    connected: readyState === 1,
    state: states[readyState] || 'unknown',
    db_name: mongoose.connection.name || config.MONGO_DB_NAME,
    uri_masked: maskMongoUri(config.MONGO_URI)
  };
}

async function disconnectMongo() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    connectPromise = null;
  }
}

module.exports = {
  mongoose,
  connectMongo,
  getMongoStatus,
  disconnectMongo
};
