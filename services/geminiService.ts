import { GoogleGenAI, Type } from "@google/genai";
import { ExtractedData, AppSettings, DEFAULT_SETTINGS } from "../types";

const SETTINGS_KEY = 'pickup-assistant-settings';

const getSettings = (): AppSettings => {
  const saved = localStorage.getItem(SETTINGS_KEY);
  return saved ? JSON.parse(saved) : DEFAULT_SETTINGS;
};

// System prompt for OpenAI-compatible APIs (DeepSeek, SiliconFlow)
const SYSTEM_PROMPT = `You are a package pickup code extractor. 
Analyze the user's SMS text and extract:
1. Courier Name (courier)
2. Pickup Code (code)
3. Location (location)

Return a JSON array of objects. Each object must have "courier", "code", and "location".
If a field is missing, use an empty string. 
Do not include markdown formatting (like \`\`\`json). Just return the raw JSON array.`;

export const extractPackageInfo = async (smsText: string): Promise<ExtractedData[]> => {
  const settings = getSettings();
  const apiKey = settings.apiKey || process.env.API_KEY;

  if (!apiKey && settings.provider === 'gemini' && process.env.API_KEY) {
    // Fallback to env if using default gemini and no user key
  } else if (!apiKey) {
    throw new Error("请在设置中配置 API Key");
  }

  try {
    // --- GEMINI STRATEGY ---
    if (settings.provider === 'gemini') {
      const ai = new GoogleGenAI({ apiKey: apiKey });
      const response = await ai.models.generateContent({
        model: settings.modelName || 'gemini-2.5-flash',
        contents: `Identify package pickup information from the following SMS text. 
        Extract the Courier Name (e.g., Cainiao, SF Express, YTO), the Pickup Code (auth code/pickup number), and the Location (e.g., cabinet name, station).
        If multiple packages are in the text, extract all of them.
        
        SMS Text: "${smsText}"`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                courier: { type: Type.STRING, description: "Name of the courier company or station" },
                code: { type: Type.STRING, description: "The pickup code or authorization number" },
                location: { type: Type.STRING, description: "Location of the package (cabinet, station address)" },
              },
              required: ["courier", "code"],
            },
          },
        },
      });

      if (response.text) {
        return JSON.parse(response.text) as ExtractedData[];
      }
      return [];
    }

    // --- DEEPSEEK / SILICONFLOW / CUSTOM STRATEGY ---
    else {
      let baseUrl = settings.baseUrl;
      if (!baseUrl) {
        if (settings.provider === 'deepseek') baseUrl = 'https://api.deepseek.com';
        if (settings.provider === 'siliconflow') baseUrl = 'https://api.siliconflow.cn/v1';
      }
      
      // Remove trailing slash if present for standard path appending
      baseUrl = baseUrl?.replace(/\/$/, '') || '';

      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: settings.modelName,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: smsText }
          ],
          response_format: { type: "json_object" }, // Many providers support this now
          stream: false
        })
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error?.message || `API Error: ${response.status}`);
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content;
      
      if (content) {
        // Clean markdown code blocks if present (some models still add them despite instructions)
        const cleanJson = content.replace(/```json\n?|```/g, '').trim();
        // The prompt asks for an array, but if the model returns an object wrapper (e.g. { packages: [...] }), handle it? 
        // Our prompt asks for a raw JSON array.
        const parsed = JSON.parse(cleanJson);
        if (Array.isArray(parsed)) {
          return parsed as ExtractedData[];
        } else if (parsed.packages && Array.isArray(parsed.packages)) {
           return parsed.packages; // Handle potential object wrapper
        }
        // If single object
        if (parsed.code) return [parsed];
      }
      return [];
    }

  } catch (error) {
    console.error("Extraction Error:", error);
    if (error instanceof Error) {
       throw new Error(`识别失败: ${error.message}`);
    }
    throw new Error("识别服务暂时不可用，请检查配置。");
  }
};
