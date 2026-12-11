const mongoose = require('mongoose');

const { Schema } = mongoose;

const ragDocumentSchema = new Schema(
  {
    doc_key: { type: String, required: true, unique: true, trim: true, maxlength: 120 },
    title: { type: String, required: true, trim: true, maxlength: 255 },
    content: { type: String, default: '' },
    file_name: { type: String, default: null },
    file_path: { type: String, default: null },
    file_type: { type: String, default: 'md', maxlength: 30 },
    file_size: { type: Number, default: 0 },
    category: { type: String, default: 'general', index: true },
    access_scope: { type: String, default: 'public', index: true },
    source_type: { type: String, default: 'upload' },
    chunk_count: { type: Number, default: 0 },
    char_count: { type: Number, default: 0 },
    is_active: { type: Boolean, default: true, index: true },
    status: { type: String, enum: ['processing', 'indexed', 'failed'], default: 'indexed', index: true },
    error_message: { type: String, default: null },
    uploaded_by: { type: Number, default: null },
    uploaded_by_username: { type: String, default: null }
  },
  {
    collection: 'rag_documents',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
  }
);

const ragDocumentChunkSchema = new Schema(
  {
    document_id: { type: Schema.Types.ObjectId, ref: 'RagDocument', required: true, index: true },
    doc_key: { type: String, default: '', index: true },
    chunk_index: { type: Number, default: 0 },
    section_heading: { type: String, default: '' },
    content: { type: String, required: true },
    char_count: { type: Number, default: 0 },
    vector_id: { type: String, required: true, index: true }
  },
  {
    collection: 'rag_document_chunks',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
  }
);
ragDocumentChunkSchema.index({ document_id: 1, chunk_index: 1 });

const ragChatSessionSchema = new Schema(
  {
    session_uuid: { type: String, required: true, unique: true },
    user_id: { type: Number, default: null, index: true },
    username: { type: String, default: null },
    user_role: { type: String, default: 'guest', index: true },
    title: { type: String, default: 'Cuộc trò chuyện mới', maxlength: 255 }
  },
  {
    collection: 'rag_chat_sessions',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
  }
);

const ragChatMessageSchema = new Schema(
  {
    session_id: { type: Schema.Types.ObjectId, ref: 'RagChatSession', required: true, index: true },
    session_uuid: { type: String, default: '', index: true },
    sender: { type: String, enum: ['user', 'assistant'], required: true, index: true },
    content: { type: String, required: true },
    question: { type: String, default: null },
    citations: { type: [Schema.Types.Mixed], default: [] },
    used_live_context: { type: Boolean, default: false },
    provider_used: { type: String, default: null },
    model_used: { type: String, default: null },
    latency_ms: { type: Number, default: 0 },
    feedback: { type: Number, enum: [1, -1, null], default: null, index: true }
  },
  {
    collection: 'rag_chat_messages',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
  }
);
ragChatMessageSchema.index({ session_id: 1, created_at: 1 });
ragChatMessageSchema.index({ sender: 1, created_at: -1 });

const chatbotConfigSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, default: 'default' },
    default_provider: {
      type: String,
      enum: ['auto', 'groq', 'gemini', 'openai', 'extractive'],
      default: 'auto'
    },
    groq_model: { type: String, default: 'openai/gpt-oss-20b' },
    gemini_model: { type: String, default: 'gemini-flash-latest' },
    gemini_fallback_model: { type: String, default: 'gemini-flash-lite-latest' },
    openai_model: { type: String, default: 'gpt-4o-mini' },
    max_output_tokens: { type: Number, default: 650, min: 128, max: 2048 },
    cache_ttl_seconds: { type: Number, default: 300, min: 0, max: 3600 },
    cohere_max_per_min: { type: Number, default: 8, min: 0, max: 60 },
    cohere_max_per_day: { type: Number, default: 30, min: 0, max: 1000 },
    updated_by_username: { type: String, default: null }
  },
  {
    collection: 'chatbot_configs',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
  }
);

const RagDocument = mongoose.models.RagDocument || mongoose.model('RagDocument', ragDocumentSchema);
const RagDocumentChunk =
  mongoose.models.RagDocumentChunk || mongoose.model('RagDocumentChunk', ragDocumentChunkSchema);
const RagChatSession =
  mongoose.models.RagChatSession || mongoose.model('RagChatSession', ragChatSessionSchema);
const RagChatMessage =
  mongoose.models.RagChatMessage || mongoose.model('RagChatMessage', ragChatMessageSchema);
const ChatbotConfig =
  mongoose.models.ChatbotConfig || mongoose.model('ChatbotConfig', chatbotConfigSchema);

module.exports = {
  RagDocument,
  RagDocumentChunk,
  RagChatSession,
  RagChatMessage,
  ChatbotConfig
};
