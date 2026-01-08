/**
 * AI/LLM Configuration
 * Using Groq API (free, fast cloud LLM)
 */

module.exports = {
  // Groq API Configuration
  // Get your free API key at: https://console.groq.com/keys
  GROQ_API_KEY: process.env.GROQ_API_KEY || '',
  GROQ_API_URL: process.env.GROQ_API_URL || 'https://api.groq.com/openai/v1/chat/completions',
  GROQ_MODEL: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
  
  // Document parsing settings
  MAX_FILE_SIZE: 10 * 1024 * 1024, // 10MB
  SUPPORTED_FORMATS: ['.pdf', '.xlsx', '.xls', '.docx', '.pptx', '.csv'],
  
  // AI response settings
  TEMPERATURE: 0.1, // Low temperature for more deterministic output
  MAX_TOKENS: 4000,
};
