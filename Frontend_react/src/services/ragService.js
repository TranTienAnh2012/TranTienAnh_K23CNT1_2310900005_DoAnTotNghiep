import api from './api';

export const ragService = {
  // User / Guest endpoints
  getSuggestions() {
    return api.get('/rag/suggestions');
  },

  sendMessage(payload) {
    return api.post('/rag/chat', payload);
  },

  getSessions() {
    return api.get('/rag/sessions');
  },

  getSessionMessages(sessionUuid) {
    return api.get(`/rag/sessions/${encodeURIComponent(sessionUuid)}/messages`);
  },

  submitFeedback(messageId, feedback) {
    return api.post(`/rag/messages/${messageId}/feedback`, { feedback });
  },

  // Admin Knowledge Base Management endpoints
  adminGetOverview() {
    return api.get('/rag/admin/overview');
  },

  adminGetDocuments() {
    return api.get('/rag/admin/documents');
  },

  adminGetDocumentChunks(docId) {
    return api.get(`/rag/admin/documents/${docId}/chunks`);
  },

  adminUploadDocument(formData) {
    return api.post('/rag/admin/documents/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },

  adminToggleDocument(docId) {
    return api.patch(`/rag/admin/documents/${docId}/toggle`);
  },

  adminDeleteDocument(docId) {
    return api.delete(`/rag/admin/documents/${docId}`);
  },

  adminSyncMySql() {
    return api.post('/rag/admin/sync-mysql');
  },

  adminReindexFromDb() {
    return api.post('/rag/admin/reindex');
  },

  adminSearchPreview(payload) {
    return api.post('/rag/admin/search-preview', payload);
  },

  adminGetLogs(params = {}) {
    return api.get('/rag/admin/logs', { params });
  }
};
