/** Modelo de texto da Groq, gratuito. O anterior (llama-3.3-70b-versatile) foi desligado em 16/08/2026. */
const DEFAULT_TEXT_MODEL = "openai/gpt-oss-120b";

/** GROQ_MODEL troca o modelo sem mexer no código: quando a Groq desligar um, ou para provar a falha. */
export const textModel = () => process.env.GROQ_MODEL?.trim() || DEFAULT_TEXT_MODEL;
