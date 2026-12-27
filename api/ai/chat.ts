import { GoogleGenAI } from "@google/genai";
import { verifyFirebaseIdToken, checkRateLimit } from "../../lib/firebaseAuthVerify.js";
import { generateContextualTheologyFallback, ChatMessage } from "../../src/services/theologyEngine.js";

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
  if (!checkRateLimit(`ai-chat:${user.uid}`, 20)) {
    return res.status(429).json({ error: "Muitas solicitações. Aguarde um instante." });
  }

  const rawMessages = Array.isArray(req.body?.messages) ? req.body.messages : [];
  const messages = rawMessages.slice(-20).map((m: any) => ({
    role: m?.role === "assistant" ? "assistant" : "user",
    content: String(m?.content || "").slice(0, 4000),
  }));
  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;

  if (apiKey && Array.isArray(messages) && messages.length > 0) {
    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      let startIndex = 0;
      while (startIndex < messages.length && messages[startIndex]?.role === "assistant") {
        startIndex++;
      }
      const validMessages = messages.slice(startIndex);

      if (validMessages.length > 0) {
        const contents = validMessages.map((m: ChatMessage) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: String(m.content || "") }],
        }));

        const candidateModels = ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash"];
        for (const modelName of candidateModels) {
          try {
            const response = await ai.models.generateContent({
              model: modelName,
              contents,
              config: {
                systemInstruction:
                  "Você é o Conselheiro e Mentor Bíblico Ecclesia IA. Ofereça respostas gentis, sábias, biblicamente fundamentadas e acolhedoras. Use versículos relevantes quando oportuno e formate as respostas com clareza em Markdown.",
                temperature: 0.7,
              },
            });

            const text = response.text || "";
            if (text.trim()) {
              return res.status(200).json({ response: text });
            }
          } catch (modelErr: any) {
            console.warn(`[Vercel API /chat] Model ${modelName} failed:`, modelErr?.message || modelErr);
          }
        }
      }
    } catch (err: any) {
      console.warn("[Vercel API /chat] Gemini chat failed:", err?.message || err);
    }
  }

  const lastUserMsg = messages?.slice().reverse().find((m: any) => m.role === "user")?.content || "Dúvida bíblica";
  const fallback = generateContextualTheologyFallback({ mode: "chat", prompt: lastUserMsg });
  return res.status(200).json({ response: fallback });
}
