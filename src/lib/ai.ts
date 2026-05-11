// ============================================================
// VIRALSCOPE AI — Anthropic AI Integration & Prompts
// ============================================================

import Anthropic from '@anthropic-ai/sdk'
import type { VideoResult, VideoAnalysis, GeneratedIdeas, GeneratedTitles, ThumbnailAnalysis } from '@/types'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY! })
const MODEL = 'claude-sonnet-4-20250514'

// ── System Prompt ─────────────────────────────────────────────

const SYSTEM_PROMPT = `Eres ViralScope AI, un experto en estrategia de contenido de YouTube con profundo conocimiento de:
- Psicología del clic y optimización de CTR
- Patrones de vídeos virales y algoritmos de YouTube
- Copywriting para títulos, hooks y descripciones
- Análisis de nichos y detección de oportunidades
- Formatos de contenido que funcionan en 2024-2025

Responde siempre en español. Sé específico, accionable y conciso. Evita generalidades.`

// ── Video Analysis ────────────────────────────────────────────

export async function analyzeVideoAI(video: VideoResult): Promise<VideoAnalysis> {
  const prompt = `Analiza este vídeo viral de YouTube con detalle profundo:

**DATOS DEL VÍDEO:**
- Título: "${video.title}"
- Canal: ${video.channelTitle} (${video.channelSubs.toLocaleString()} suscriptores)
- Views: ${video.viewCount.toLocaleString()} | Views/día: ${video.viewsPerDay.toLocaleString()}
- Outlier Score: ×${video.outlierScore} (${video.outlierCategory})
- Publicado hace: ${video.daysOld} días
- Duración: ${video.duration}
- Ratio Views/Subs: ${video.viewsToSubsRatio}x

Proporciona un análisis JSON con esta estructura exacta:
{
  "whyItWorked": "Explicación de 2-3 razones principales por qué funcionó (100-150 palabras)",
  "hookType": "Tipo de hook usado en el título (ej: Transformación personal, Dato sorprendente, Pregunta retórica)",
  "titleStructure": "Patrón del título (ej: [Acción] + [Número de días] + [Resultado inesperado])",
  "mainPromise": "La promesa principal que hace el título al espectador",
  "dominantEmotion": "Emoción principal que genera (curiosidad, esperanza, miedo, etc.)",
  "targetAudience": "Descripción específica del público objetivo (edad, intereses, problema)",
  "replicableFormat": "Cómo replicar este formato en otro vídeo (2-3 ideas concretas)",
  "similarIdeas": ["idea 1", "idea 2", "idea 3", "idea 4", "idea 5"],
  "opportunityScore": 8
}

Responde SOLO con el JSON, sin markdown ni explicaciones adicionales.`

  const message = await client.messages.create({
    model: MODEL,
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: prompt }],
  })

  const text = message.content[0].type === 'text' ? message.content[0].text : ''
  const clean = text.replace(/```json\n?|\n?```/g, '').trim()

  try {
    const parsed = JSON.parse(clean)
    return {
      videoId: video.id,
      ...parsed,
      analysisModel: MODEL,
      createdAt: new Date().toISOString(),
    }
  } catch {
    throw new Error('Failed to parse AI analysis response')
  }
}

// ── Video Analysis Streaming ──────────────────────────────────

export async function* analyzeVideoStream(video: VideoResult): AsyncGenerator<string> {
  const prompt = `Analiza este vídeo viral de YouTube:

Título: "${video.title}"
Canal: ${video.channelTitle} (${video.channelSubs.toLocaleString()} subs)
Views: ${video.viewCount.toLocaleString()} | Views/día: ${video.viewsPerDay.toLocaleString()}
Outlier Score: ×${video.outlierScore}
Publicado hace: ${video.daysOld} días

Analiza en este orden (usa los emojis como separadores):

🎯 **Por qué funcionó** (2-3 razones específicas)
🎣 **Hook y estructura del título**
👥 **Público objetivo**
🔄 **Formato replicable**
💡 **Oportunidad**: ¿Vale la pena replicarlo? ¿Cómo?`

  const stream = client.messages.stream({
    model: MODEL,
    max_tokens: 600,
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: prompt }],
  })

  for await (const event of stream) {
    if (
      event.type === 'content_block_delta' &&
      event.delta.type === 'text_delta'
    ) {
      yield event.delta.text
    }
  }
}

// ── Ideas Generator ───────────────────────────────────────────

export async function generateIdeasAI(
  keyword: string,
  context?: string,
  topVideos?: VideoResult[]
): Promise<GeneratedIdeas> {
  const videosContext = topVideos?.length
    ? `\n\nVídeos virales de referencia en este nicho:\n${topVideos
        .slice(0, 5)
        .map((v, i) => `${i + 1}. "${v.title}" (×${v.outlierScore} outlier, ${v.viewCount.toLocaleString()} views)`)
        .join('\n')}`
    : ''

  const prompt = `Genera ideas de contenido viral para YouTube sobre: "${keyword}"
${context ? `\nContexto adicional: ${context}` : ''}${videosContext}

Responde con un JSON con esta estructura exacta:
{
  "videoIdeas": ["idea 1", "idea 2", "idea 3", "idea 4", "idea 5", "idea 6", "idea 7", "idea 8", "idea 9", "idea 10"],
  "titleAlternatives": ["título 1", "título 2", "título 3", "título 4", "título 5", "título 6", "título 7", "título 8", "título 9", "título 10"],
  "hooks": ["hook 1", "hook 2", "hook 3", "hook 4", "hook 5", "hook 6", "hook 7", "hook 8", "hook 9", "hook 10"],
  "storytellingAngles": ["ángulo 1", "ángulo 2", "ángulo 3", "ángulo 4", "ángulo 5"],
  "shortsFormats": ["formato shorts 1", "formato shorts 2", "formato shorts 3", "formato shorts 4", "formato shorts 5"],
  "longVideoFormats": ["formato largo 1", "formato largo 2", "formato largo 3", "formato largo 4", "formato largo 5"]
}

Reglas:
- Ideas específicas y accionables, no genéricas
- Títulos optimizados para CTR (curiosidad, números, promesas claras)
- Hooks son frases de apertura para los primeros 5 segundos del vídeo
- Responde SOLO con el JSON`

  const message = await client.messages.create({
    model: MODEL,
    max_tokens: 2048,
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: prompt }],
  })

  const text = message.content[0].type === 'text' ? message.content[0].text : ''
  const clean = text.replace(/```json\n?|\n?```/g, '').trim()

  try {
    const parsed = JSON.parse(clean)
    return {
      id: crypto.randomUUID(),
      sourceKeyword: keyword,
      ...parsed,
      createdAt: new Date().toISOString(),
    }
  } catch {
    throw new Error('Failed to parse ideas response')
  }
}

// ── Titles & Hooks Generator ──────────────────────────────────

export async function generateTitlesAI(
  topic: string,
  tone: string = 'motivacional'
): Promise<GeneratedTitles> {
  const prompt = `Genera títulos y hooks para un vídeo de YouTube sobre: "${topic}"
Tono: ${tone}

Responde con JSON:
{
  "titles": ["título 1", "título 2", "título 3", "título 4", "título 5", "título 6", "título 7", "título 8", "título 9", "título 10"],
  "hooks": ["hook 1", "hook 2", "hook 3", "hook 4", "hook 5", "hook 6", "hook 7", "hook 8", "hook 9", "hook 10"]
}

Reglas para títulos:
- Entre 50-70 caracteres
- Incluye números cuando sea posible
- Usa palabras de alto impacto: NUNCA, SIEMPRE, SECRETO, REAL, VERDAD, etc.
- Genera curiosidad o urgencia
- Específico (no genérico)

Reglas para hooks (frases de apertura del vídeo):
- Máximo 15 palabras
- Genera curiosidad inmediata o plantea un problema
- Variar entre: pregunta, afirmación sorprendente, dato inesperado, promesa

Responde SOLO con el JSON.`

  const message = await client.messages.create({
    model: MODEL,
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: prompt }],
  })

  const text = message.content[0].type === 'text' ? message.content[0].text : ''
  const clean = text.replace(/```json\n?|\n?```/g, '').trim()

  try {
    const parsed = JSON.parse(clean)
    return {
      id: crypto.randomUUID(),
      topic,
      tone,
      ...parsed,
      createdAt: new Date().toISOString(),
    }
  } catch {
    throw new Error('Failed to parse titles response')
  }
}

// ── Thumbnail Analyzer ────────────────────────────────────────

export async function analyzeThumbnailAI(
  videoTitle: string,
  thumbnailUrl: string,
  channelName: string
): Promise<ThumbnailAnalysis> {
  const prompt = `Analiza esta miniatura de YouTube y genera prompts para crear miniaturas similares.

Canal: ${channelName}
Título del vídeo: "${videoTitle}"
URL de la miniatura: ${thumbnailUrl}

Basándote en el título y el canal, infiere el probable diseño de la miniatura y genera:

{
  "visualDescription": "Descripción visual detallada de cómo probablemente es la miniatura",
  "patternUsed": "Patrón de diseño (ej: Persona + Texto grande, Antes/Después, Número destacado)",
  "dominantColors": ["#E63946", "#F4D35E", "#1A1A2E"],
  "visualEmotion": "Emoción que genera visualmente",
  "textOverlay": "Texto que probablemente aparece en la miniatura",
  "composition": "Tipo de composición (regla de tercios, centrada, dividida)",
  "basePrompt": "Prompt detallado en inglés para Midjourney/DALL-E para crear una miniatura similar (50-80 palabras)",
  "promptVariations": [
    "Variación 1: diferente color scheme pero mismo patrón",
    "Variación 2: enfoque en el texto en lugar de la persona",
    "Variación 3: estilo más minimalista"
  ]
}

Responde SOLO con el JSON.`

  const message = await client.messages.create({
    model: MODEL,
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: prompt }],
  })

  const text = message.content[0].type === 'text' ? message.content[0].text : ''
  const clean = text.replace(/```json\n?|\n?```/g, '').trim()

  try {
    const parsed = JSON.parse(clean)
    return {
      videoId: '',
      ...parsed,
      createdAt: new Date().toISOString(),
    }
  } catch {
    throw new Error('Failed to parse thumbnail analysis')
  }
}

// ── Niche Analyzer ────────────────────────────────────────────

export async function analyzeNicheAI(nicheName: string, videos: VideoResult[]) {
  const prompt = `Analiza el nicho "${nicheName}" de YouTube basándote en estos datos:

Vídeos analizados: ${videos.length}
Views promedio: ${Math.round(videos.reduce((a, v) => a + v.viewCount, 0) / videos.length).toLocaleString()}
Outlier score promedio: ${(videos.reduce((a, v) => a + v.outlierScore, 0) / videos.length).toFixed(1)}
Top vídeo: "${videos[0]?.title}" (${videos[0]?.viewCount.toLocaleString()} views)

Responde con JSON:
{
  "competitionLevel": "low|medium|high",
  "growthPotential": "low|medium|high",
  "monetizationLevel": "low|medium|high",
  "estimatedCPM": 5.5,
  "keyInsights": ["insight 1", "insight 2", "insight 3"],
  "bestContentFormats": ["formato 1", "formato 2", "formato 3"],
  "targetDemographic": "descripción del público principal"
}

Responde SOLO con el JSON.`

  const message = await client.messages.create({
    model: MODEL,
    max_tokens: 512,
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: prompt }],
  })

  const text = message.content[0].type === 'text' ? message.content[0].text : '{}'
  const clean = text.replace(/```json\n?|\n?```/g, '').trim()

  try {
    return JSON.parse(clean)
  } catch {
    return { competitionLevel: 'medium', growthPotential: 'medium', monetizationLevel: 'medium', estimatedCPM: 5 }
  }
}
