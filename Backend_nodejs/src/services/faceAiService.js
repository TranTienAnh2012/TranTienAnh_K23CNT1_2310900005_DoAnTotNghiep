const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const config = require('../config/env');

/**
 * Service gọi HTTP sang Face_ai microservice (Python + FastAPI)
 */
class FaceAiService {
  constructor() {
    this.baseUrl = config.FACE_AI_URL;
    this.secret = config.INTERNAL_AI_SECRET;
  }

  /**
   * Tạo axios instance đính kèm Secret Header xác thực nội bộ
   */
  getClient() {
    return axios.create({
      baseURL: this.baseUrl,
      timeout: 15000,
      headers: {
        'x-internal-secret': this.secret
      }
    });
  }

  /**
   * Trích xuất vector embedding (512 chiều) từ ảnh đăng ký khuôn mặt
   * @param {string|Buffer} imageInput Đường dẫn file ảnh hoặc Buffer
   * @param {string} [filename='image.jpg'] Tên file
   * @returns {Promise<{ success: boolean, embedding: number[], quality: object, message?: string }>}
   */
  async extractEmbedding(imageInput, filename = 'image.jpg') {
    try {
      const client = this.getClient();
      const form = new FormData();

      if (typeof imageInput === 'string') {
        form.append('file', fs.createReadStream(imageInput));
      } else {
        form.append('file', imageInput, { filename });
      }

      const response = await client.post('/extract-embedding', form, {
        headers: {
          ...form.getHeaders()
        }
      });

      return {
        success: true,
        embedding: response.data.embedding,
        quality: response.data.quality || {},
        faceBox: response.data.box,
        message: response.data.message || 'Trích xuất đặc trưng khuôn mặt thành công'
      };
    } catch (error) {
      console.warn(`[FaceAiService] extractEmbedding failed: ${error.message}`);
      
      // Dự phòng nếu Face_ai đang khởi động hoặc chưa chạy:
      // Tạo embedding mô phỏng chuẩn hóa (normalized 512 dimensions) cho mục đích phát triển
      if (config.NODE_ENV === 'development') {
        console.info('[FaceAiService] Fallback to simulated 512-d embedding in dev mode');
        const simulated = Array.from({ length: 512 }, () => (Math.random() - 0.5) * 0.1);
        const norm = Math.sqrt(simulated.reduce((sum, v) => sum + v * v, 0));
        return {
          success: true,
          embedding: simulated.map(v => v / norm),
          quality: { brightness: 120, blurScore: 85, isFrontal: true },
          message: 'Trích xuất đặc trưng khuôn mặt thành công (Chế độ mô phỏng AI Dev)'
        };
      }

      return {
        success: false,
        message: 'Lỗi từ dịch vụ AI nhận diện: ' + (error.response?.data?.detail || error.message)
      };
    }
  }

  /**
   * Đối soát khuôn mặt điểm danh/ca thi với embedding đã đăng ký
   * @param {string|Buffer} imageInput File ảnh chụp lúc check-in
   * @param {number[]} registeredEmbedding Vector 512 chiều đã lưu trong CSDL
   * @param {string} [filename='checkin.jpg']
   * @returns {Promise<{ success: boolean, isMatch: boolean, similarity: number, threshold: number, message: string }>}
   */
  async verifyFace(imageInput, registeredEmbedding, filename = 'checkin.jpg') {
    try {
      const client = this.getClient();
      const form = new FormData();

      if (typeof imageInput === 'string') {
        form.append('file', fs.createReadStream(imageInput));
      } else {
        form.append('file', imageInput, { filename });
      }

      form.append('registered_embedding', JSON.stringify(registeredEmbedding));
      form.append('threshold', config.SIMILARITY_THRESHOLD.toString());

      const response = await client.post('/verify-face', form, {
        headers: {
          ...form.getHeaders()
        }
      });

      return {
        success: true,
        isMatch: response.data.is_match,
        similarity: response.data.similarity_score,
        threshold: response.data.threshold || config.SIMILARITY_THRESHOLD,
        message: response.data.message || 'Xác thực khuôn mặt thành công'
      };
    } catch (error) {
      console.warn(`[FaceAiService] verifyFace failed: ${error.message}`);
      return {
        success: false,
        isMatch: false,
        similarity: 0,
        threshold: config.SIMILARITY_THRESHOLD,
        message: 'Không thể đối soát khuôn mặt Face AI: ' + (error.response?.data?.detail || error.message)
      };
    }
  }

  /**
   * Tính Cosine Similarity giữa 2 vector đặc trưng
   */
  cosineSimilarity(vecA, vecB) {
    if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length !== vecB.length) return 0;
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < vecA.length; i++) {
      dotProduct += vecA[i] * vecB[i];
      normA += vecA[i] * vecA[i];
      normB += vecB[i] * vecB[i];
    }
    if (normA === 0 || normB === 0) return 0;
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  /**
   * Đối soát vector khuôn mặt đăng ký mới với toàn bộ vector đã tồn tại trong hệ thống (Sinh viên + Giảng viên)
   * Loại trừ chính ID của đối tượng đang cập nhật (nếu là cập nhật lại khuôn mặt của chính họ)
   */
  async findDuplicateFace(cameraVec, excludeStudentId = null, excludeTeacherId = null) {
    const { pool } = require('../config/db');
    const threshold = config.DUPLICATE_FACE_THRESHOLD || 0.48;

    let studentQuery = `
      SELECT id, user_id, ma_sv AS user_code, ho_ten, face_embedding, 'student' AS role 
      FROM sinh_vien 
      WHERE face_embedding IS NOT NULL AND is_deleted = FALSE
    `;
    const studentParams = [];
    if (excludeStudentId) {
      studentQuery += ' AND id != ?';
      studentParams.push(excludeStudentId);
    }
    const [students] = await pool.execute(studentQuery, studentParams);

    let teacherQuery = `
      SELECT id, user_id, ma_gv AS user_code, ho_ten, face_embedding, 'teacher' AS role 
      FROM \`tk_khoa_&_giang_vien\` 
      WHERE face_embedding IS NOT NULL AND is_deleted = FALSE
    `;
    const teacherParams = [];
    if (excludeTeacherId) {
      teacherQuery += ' AND id != ?';
      teacherParams.push(excludeTeacherId);
    }
    const [teachers] = await pool.execute(teacherQuery, teacherParams);

    const candidates = [...students, ...teachers];
    let highestMatch = null;
    let highestSimilarity = 0;

    for (const candidate of candidates) {
      let dbVec = candidate.face_embedding;
      while (typeof dbVec === 'string') {
        try {
          dbVec = JSON.parse(dbVec);
        } catch (e) {
          break;
        }
      }
      if (!Array.isArray(dbVec) || dbVec.length === 0) continue;

      const sim = this.cosineSimilarity(cameraVec, dbVec);
      if (sim > highestSimilarity) {
        highestSimilarity = sim;
        highestMatch = candidate;
      }
    }

    const matchPercent = Math.round(highestSimilarity * 1000) / 10;
    if (highestMatch && highestSimilarity >= threshold) {
      return {
        isDuplicate: true,
        matchedUser: {
          id: highestMatch.id,
          user_id: highestMatch.user_id,
          user_code: highestMatch.user_code,
          ho_ten: highestMatch.ho_ten,
          role: highestMatch.role,
          roleLabel: highestMatch.role === 'student' ? 'Sinh viên' : 'Giảng viên'
        },
        similarity: matchPercent,
        threshold: Math.round(threshold * 100)
      };
    }

    return {
      isDuplicate: false,
      similarity: matchPercent,
      threshold: Math.round(threshold * 100)
    };
  }

  /**
   * Ước lượng góc xoay đầu (Head Pose Yaw/Pitch/Roll) và landmarks thời gian thực
   * @param {string|Buffer} imageInput
   * @param {string} [filename='frame.jpg']
   */
  async detectPose(imageInput, filename = 'frame.jpg') {

    try {
      const client = this.getClient();
      const form = new FormData();
      if (typeof imageInput === 'string') {
        form.append('file', fs.createReadStream(imageInput));
      } else {
        form.append('file', imageInput, { filename });
      }
      const response = await client.post('/detect-pose', form, {
        headers: { ...form.getHeaders() }
      });
      return response.data;
    } catch (error) {
      return { success: false, face_detected: false, error: error.message };
    }
  }
}

module.exports = new FaceAiService();

