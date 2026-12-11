const path = require('path');
const dotenv = require('dotenv');

// Tìm file .env ở thư mục gốc SmartEdu_System (thư mục cha của Backend_nodejs)
const rootEnvPath = path.resolve(__dirname, '../../../.env');
const localEnvPath = path.resolve(__dirname, '../../.env');

const result = dotenv.config({ path: rootEnvPath });
if (result.error) {
  // Dự phòng nạp file .env cục bộ nếu không tìm thấy file gốc
  dotenv.config({ path: localEnvPath });
}

module.exports = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: parseInt(process.env.PORT, 10) || 5000,

  // Database MySQL (Dữ liệu nghiệp vụ chính: Sinh viên, Giảng viên, Lịch học, Điểm, Học phí...)
  DB_HOST: process.env.DB_HOST || 'localhost',
  DB_PORT: parseInt(process.env.DB_PORT, 10) || 3309,
  DB_USER: process.env.DB_USER || 'root',
  DB_PASSWORD: process.env.DB_PASSWORD || '',
  DB_NAME: process.env.DB_NAME || 'smart_edu_db',

  // Database MongoDB (Cơ sở dữ liệu thứ 2 chuyên lưu trữ tài liệu RAG, chunks và lịch sử hội thoại AI)
  MONGO_URI: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/smart_edu_rag',
  MONGO_DB_NAME: process.env.MONGO_DB_NAME || 'smart_edu_rag',

  // JWT
  JWT_SECRET: process.env.JWT_SECRET || 'smartedu_secret_key_2026',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',

  // GPS Config
  CAMPUS_LAT: parseFloat(process.env.CAMPUS_LAT) || 21.028511,
  CAMPUS_LNG: parseFloat(process.env.CAMPUS_LNG) || 105.854444,
  ALLOWED_RADIUS_METERS: parseFloat(process.env.ALLOWED_RADIUS_METERS) || 150,

  // Server Base URL (Tự động lắp ghép từ PORT)
  BACKEND_URL: process.env.BACKEND_URL || `http://localhost:${process.env.PORT || 5000}`,
  FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:5173',

  // Face AI Microservice (Python FastAPI)
  FACE_AI_HOST: process.env.FACE_AI_HOST || '127.0.0.1',
  FACE_AI_PORT: parseInt(process.env.FACE_AI_PORT, 10) || 8000,
  FACE_AI_URL: process.env.FACE_AI_URL || 'http://127.0.0.1:8000',
  INTERNAL_AI_SECRET: process.env.INTERNAL_AI_SECRET || 'SmartEdu_FaceAI_Secret_Key_9999',
  SIMILARITY_THRESHOLD: parseFloat(process.env.SIMILARITY_THRESHOLD) || 0.52,
  DUPLICATE_FACE_THRESHOLD: parseFloat(process.env.DUPLICATE_FACE_THRESHOLD) || 0.48,

  // RAG Chat AI Microservice (Python FastAPI + ChromaDB)
  RAG_AI_HOST: process.env.RAG_AI_HOST || '127.0.0.1',
  RAG_AI_PORT: parseInt(process.env.RAG_AI_PORT, 10) || 8001,
  RAG_AI_URL: process.env.RAG_AI_URL || `http://${process.env.RAG_AI_HOST || '127.0.0.1'}:${process.env.RAG_AI_PORT || 8001}`,

  // Email SMTP Gmail
  EMAIL_HOST: process.env.EMAIL_HOST || 'smtp.gmail.com',
  EMAIL_PORT: parseInt(process.env.EMAIL_PORT, 10) || 587,
  EMAIL_SECURE: process.env.EMAIL_SECURE === 'true',
  EMAIL_USER: process.env.EMAIL_USER || 'tienanhtran755@gmail.com',
  EMAIL_APP_PASSWORD: process.env.EMAIL_APP_PASSWORD || 'qkqzhjydksbsurnh',
  EMAIL_VERIFY_EXPIRES_MINUTES: parseInt(process.env.EMAIL_VERIFY_EXPIRES_MINUTES, 10) || 15,
  RESET_PASSWORD_EXPIRES_MINUTES: parseInt(process.env.RESET_PASSWORD_EXPIRES_MINUTES, 10) || 15
};
