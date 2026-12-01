const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const config = require('../config/env');

/**
 * Proxy HTTP nội bộ từ Backend_nodejs (:5000) sang Rag_Chat_AI (:8001)
 * Đính kèm header `x-internal-secret` (cùng chuẩn với FaceAiService).
 */
class RagProxyService {
  constructor() {
    this.baseUrl = config.RAG_AI_URL;
    this.secret = config.INTERNAL_AI_SECRET;
  }

  getClient(timeout = 30000) {
    return axios.create({
      baseURL: this.baseUrl,
      timeout,
      headers: {
        'x-internal-secret': this.secret
      }
    });
  }

  async getHealth() {
    try {
      const res = await this.getClient(4000).get('/health');
      return { online: true, ...res.data };
    } catch (error) {
      return {
        online: false,
        status: 'offline',
        message: `Dịch vụ Rag_Chat_AI (${this.baseUrl}) chưa phản hồi: ${error.message}`
      };
    }
  }

  async getStats() {
    const res = await this.getClient(8000).get('/internal/stats');
    return res.data;
  }

  async chat(payload) {
    const res = await this.getClient(22000).post('/internal/chat', payload);
    return res.data;
  }

  async searchPreview(payload) {
    const res = await this.getClient(15000).post('/internal/search-preview', payload);
    return res.data;
  }

  async ingestFile(filePath, originalName, meta) {
    const form = new FormData();
    form.append('file', fs.createReadStream(filePath), { filename: originalName });
    form.append('doc_key', meta.doc_key);
    form.append('title', meta.title);
    form.append('category', meta.category || 'general');
    form.append('access_scope', meta.access_scope || 'public');
    form.append('source_type', meta.source_type || 'upload');

    const res = await this.getClient(60000).post('/internal/ingest-file', form, {
      headers: {
        ...form.getHeaders()
      },
      maxBodyLength: Infinity,
      maxContentLength: Infinity
    });
    return res.data;
  }

  async ingestText(payload) {
    const res = await this.getClient(45000).post('/internal/ingest-text', payload);
    return res.data;
  }

  async deleteDocument(docKey) {
    const res = await this.getClient(15000).delete(`/internal/documents/${encodeURIComponent(docKey)}`);
    return res.data;
  }

  async reindex(chunks, clearExisting = true) {
    const res = await this.getClient(90000).post('/internal/reindex', {
      chunks,
      clear_existing: clearExisting
    });
    return res.data;
  }
}

module.exports = new RagProxyService();
