import { GoogleGenAI } from "@google/genai";
import { verifyFirebaseIdToken, checkRateLimit } from "../../lib/firebaseAuthVerify.js";
import { buildTheologyPrompts, generateContextualTheologyFallback, TheologyRequest } from "../../src/services/theologyEngine.js";

export default async function handler(req: any, res: any) {
  const origin = req.headers?.origin || "";
  const allowedOrigins = [
    "https://minist-rio-frutos-do-esp-rito.vercel.app",
    "http://localhost:3000",
    "http://localhost:5173",
  ];
  if (allowedOrigins.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const user = await verifyFirebaseIdToken(req.headers?.authorization);
  if (!user) {
    return res.status(401).json({ error: "Faça login para usar este recurso." });
  }
  if (!checkRateLimit(`ai-theology:${user.uid}`, 20)) {
    return res.status(429).json({ error: "Muitas solicitações. Aguarde um instante." });
  }

  const payload: TheologyRequest = {
    ...(req.body || {}),
    prompt: String(req.body?.prompt || "").slice(0, 6000),
    context: req.body?.context ? String(req.body.context).slice(0, 8000) : undefined,
  };
  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;

  if (apiKey) {
    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      const { systemInstruction, userPrompt } = buildTheologyPrompts(payload);
      const candidateModels = ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash"];

      for (const modelName of candidateModels) {
        try {
          const response = await ai.models.generateContent({
            model: modelName,
            contents: userPrompt,
            config: {
              systemInstruction,
              temperature: 0.7,
            },
          });

          const text = response.text || "";
          if (text.trim()) {
            return res.status(200).json({ result: text, source: "gemini" });
          }
        } catch (modelErr: any) {
          console.warn(`[Vercel API /theology] Model ${modelName} failed:`, modelErr?.message || modelErr);
        }
      }
    } catch (err: any) {
      console.warn("[Vercel API /theology] Gemini generation failed:", err?.message || err);
    }
  }

  // Resilient fallback
  const fallback = generateContextualTheologyFallback(payload);
  return res.status(200).json({ result: fallback, source: "curated-theology" });
}
