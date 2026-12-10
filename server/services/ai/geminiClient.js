const { GEMINI_API_KEY, GEMINI_MODEL } = require("../../config/env");

/**
 * Small, lazy Gemini boundary. Keeping SDK loading inside generateText lets the
 * API boot and non-AI features run when GEMINI_API_KEY is not configured.
 */
function createGeminiClient({
  apiKey = GEMINI_API_KEY,
  model = GEMINI_MODEL,
  loadSdk = () => import("@google/genai"),
} = {}) {
  let clientPromise;

  // Lazily initializes and returns the configured Google GenAI client.
  async function getClient() {
    if (!apiKey) {
      const error = new Error("Gemini AI is not configured on this server.");
      error.code = "AI_NOT_CONFIGURED";
      throw error;
    }

    if (!clientPromise) {
      clientPromise = loadSdk().then(({ GoogleGenAI }) => new GoogleGenAI({ apiKey }));
    }
    return clientPromise;
  }

  // Sends a prompt to the Gemini model and returns the generated text.
  async function generateText(input, options = {}) {
    if (typeof input !== "string" || !input.trim()) {
      throw new TypeError("Gemini prompt must be a non-empty string.");
    }

    const client = await getClient();
    const interaction = await client.interactions.create({
      model,
      input: input.trim(),
      store: false,
      ...(options.response_format ? { response_format: options.response_format } : {}),
    });
    const text = interaction?.output_text;
    if (typeof text !== "string" || !text.trim()) {
      const error = new Error("Gemini returned an empty response.");
      error.code = "AI_EMPTY_RESPONSE";
      throw error;
    }
    return text.trim();
  }

  return { generateText };
}

module.exports = { createGeminiClient };
