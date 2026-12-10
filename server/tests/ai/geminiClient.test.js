const { createGeminiClient } = require("../../services/ai/geminiClient");

describe("Gemini client boundary", () => {
  test("does not require a Gemini key until a feature calls it", async () => {
    const loadSdk = jest.fn();
    const client = createGeminiClient({ apiKey: "", loadSdk });

    await expect(client.generateText("Summarize this lecture")).rejects.toMatchObject({
      code: "AI_NOT_CONFIGURED",
    });
    expect(loadSdk).not.toHaveBeenCalled();
  });

  test("rejects empty prompts before calling Gemini", async () => {
    const loadSdk = jest.fn();
    const client = createGeminiClient({ apiKey: "test-key", loadSdk });

    await expect(client.generateText("  ")).rejects.toThrow("non-empty string");
    expect(loadSdk).not.toHaveBeenCalled();
  });

  test("sends a stateless request and returns trimmed model output", async () => {
    const create = jest.fn().mockResolvedValue({ output_text: "  A concise summary.  " });
    const GoogleGenAI = jest.fn(() => ({ interactions: { create } }));
    const loadSdk = jest.fn().mockResolvedValue({ GoogleGenAI });
    const client = createGeminiClient({
      apiKey: "test-key",
      model: "test-model",
      loadSdk,
    });

    await expect(client.generateText("  Summarize this lecture  ")).resolves.toBe(
      "A concise summary."
    );
    expect(GoogleGenAI).toHaveBeenCalledWith({ apiKey: "test-key" });
    expect(create).toHaveBeenCalledWith({
      model: "test-model",
      input: "Summarize this lecture",
      store: false,
    });
  });

  test("rejects empty model output", async () => {
    const create = jest.fn().mockResolvedValue({ output_text: "  " });
    const loadSdk = jest.fn().mockResolvedValue({
      GoogleGenAI: jest.fn(() => ({ interactions: { create } })),
    });
    const client = createGeminiClient({ apiKey: "test-key", loadSdk });

    await expect(client.generateText("Generate something")).rejects.toMatchObject({
      code: "AI_EMPTY_RESPONSE",
    });
  });
});
