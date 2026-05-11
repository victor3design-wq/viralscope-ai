# ViralScope AI — Setup Guide

## Stack
- **Next.js 14** (App Router) + TypeScript
- **Tailwind CSS** + shadcn/ui
- **Supabase** — auth, database, RLS
- **YouTube Data API v3** — vídeos, canales, estadísticas
- **Anthropic Claude** — análisis IA y generación de ideas
- **Stripe** — planes y sistema de créditos

---

## 1. Clonar e instalar

```bash
git clone <your-repo>
cd viralscope-ai
npm install
cp .env.example .env.local   # Windows: copy .env.example .env.local
```

---

## 2. Variables de entorno

Crea un archivo `.env.local` en la raíz del proyecto:

```env
# ── YouTube ───────────────────────────────────────────────────
# Consigue tu key en: https://console.cloud.google.com/
# Activa "YouTube Data API v3" en tu proyecto
YOUTUBE_API_KEY=AIzaSy...

# ── Anthropic ─────────────────────────────────────────────────
# Consigue tu key en: https://console.anthropic.com/
ANTHROPIC_API_KEY=sk-ant-api03-...

# ── Supabase ──────────────────────────────────────────────────
# Consigue estas en: https://supabase.com/dashboard → Settings → API
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

# ── Stripe ────────────────────────────────────────────────────
# Consigue estas en: https://dashboard.stripe.com/apikeys
STRIPE_SECRET_KEY=sk_live_...       # o sk_test_ para desarrollo
STRIPE_WEBHOOK_SECRET=whsec_...     # Desde Stripe CLI o dashboard webhooks

# ── Stripe Price IDs ──────────────────────────────────────────
# Crea productos en Stripe dashboard y copia los Price IDs
STRIPE_PRO_PRICE_ID=price_...
STRIPE_PREMIUM_PRICE_ID=price_...

# ── App URL ───────────────────────────────────────────────────
NEXT_PUBLIC_APP_URL=http://localhost:3000  # En producción: https://tudominio.com
```

---

## 3. Configurar Supabase

### 3a. Crear proyecto
1. Ve a [supabase.com](https://supabase.com) → New project
2. Copia la URL y las API keys al `.env.local`

### 3b. Ejecutar el schema
1. Supabase Dashboard → SQL Editor
2. Copia y ejecuta el contenido de `supabase/migrations/001_initial_schema.sql`

### 3c. Configurar Auth
1. Supabase Dashboard → Authentication → Providers
2. Activa Email y Google (opcional)
3. En URL Configuration → Site URL: `http://localhost:3000`
4. Redirect URLs: `http://localhost:3000/auth/callback`

---

## 4. Configurar YouTube Data API

1. Ve a [console.cloud.google.com](https://console.cloud.google.com)
2. Crea un proyecto nuevo o selecciona uno existente
3. APIs & Services → Enable APIs → busca "YouTube Data API v3" → Enable
4. Credentials → Create credentials → API Key
5. Restringe la key a YouTube Data API v3 (recomendado)

**Cuota gratuita:** 10.000 unidades/día
- Búsqueda: ~100 unidades por request
- Detalles de vídeo: ~1 unidad por vídeo
- Detalles de canal: ~1 unidad por canal

---

## 5. Configurar Stripe

### Para desarrollo (test mode):
```bash
# Instala Stripe CLI
brew install stripe/stripe-cli/stripe

# Login
stripe login

# Escucha webhooks en local
stripe listen --forward-to localhost:3000/api/stripe/webhook
# Esto te dará el STRIPE_WEBHOOK_SECRET
```

### Crear productos en Stripe:
1. Stripe Dashboard → Products → Add product
2. **Pro Plan**: €29/mes → copia el Price ID → `STRIPE_PRO_PRICE_ID`
3. **Premium Plan**: €79/mes → copia el Price ID → `STRIPE_PREMIUM_PRICE_ID`

---

## 6. Ejecutar en desarrollo

```bash
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000)

---

## 7. Deploy en Vercel

```bash
# Instala Vercel CLI
npm i -g vercel

# Deploy
vercel

# Configura las env variables en Vercel Dashboard:
# Settings → Environment Variables → añade todas las del .env.local
```

### Webhook en producción:
1. Stripe Dashboard → Webhooks → Add endpoint
2. URL: `https://tudominio.com/api/stripe/webhook`
3. Eventos: `checkout.session.completed`, `customer.subscription.deleted`, `invoice.payment_failed`
4. Copia el Signing secret → `STRIPE_WEBHOOK_SECRET`

---

## 8. Estructura del proyecto

```
viralscope-ai/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── youtube/search/route.ts   ← YouTube API + scoring
│   │   │   ├── analyze/route.ts          ← AI analysis (stream + full)
│   │   │   ├── ideas/route.ts            ← Ideas generator
│   │   │   ├── titles/route.ts           ← Titles & hooks
│   │   │   └── stripe/webhook/route.ts   ← Stripe events
│   │   ├── dashboard/
│   │   │   ├── layout.tsx                ← Sidebar + topbar
│   │   │   └── page.tsx                  ← Dashboard principal
│   │   ├── search/page.tsx               ← Formulario de búsqueda
│   │   ├── results/[id]/page.tsx         ← Resultados con video cards
│   │   ├── analyzer/page.tsx             ← Analizador individual
│   │   ├── niches/page.tsx               ← Explorador de nichos
│   │   ├── thumbnails/page.tsx           ← Analizador miniaturas
│   │   ├── ideas/page.tsx                ← Generador de ideas
│   │   ├── titles/page.tsx               ← Generador títulos/hooks
│   │   ├── history/page.tsx              ← Historial búsquedas
│   │   ├── pricing/page.tsx              ← Planes y precios
│   │   └── settings/page.tsx             ← Configuración
│   ├── lib/
│   │   ├── youtube.ts      ← YouTube API + Outlier Score formula
│   │   ├── ai.ts           ← Anthropic prompts + streaming
│   │   └── supabase.ts     ← DB client + credits system
│   └── types/
│       └── index.ts        ← All TypeScript types
├── supabase/
│   └── migrations/
│       └── 001_initial_schema.sql   ← DB schema completo
├── .env.local              ← Variables de entorno (NO subir a git)
├── next.config.ts
├── tailwind.config.ts
└── package.json
```

---

## 9. Outlier Score Formula

```typescript
// Si tenemos el promedio histórico del canal:
outlier_score = video_views / channel_avg_views

// Si no (fallback):
outlier_score = (views_per_day * 0.4) + (views/subs_ratio * 0.4) + (freshness * 0.2)

// Clasificación:
// 0-1:  Normal       (gris)
// 1-3:  Interesante  (verde)
// 3-10: Viral        (ámbar)
// 10+:  Oportunidad  (rojo 🔥)
```

---

## 10. Sistema de créditos

| Acción              | Créditos |
|---------------------|----------|
| Búsqueda            | 5        |
| Análisis IA         | 3        |
| Generar ideas       | 5        |
| Generar títulos     | 3        |
| Analizar miniatura  | 2        |

| Plan    | Créditos/mes | Precio |
|---------|-------------|--------|
| Free    | 100         | Gratis |
| Pro     | 84.000      | €29/mes|
| Premium | 500.000     | €79/mes|

---

## Soporte

Si tienes problemas con el setup, revisa:
- YouTube API quota: [console.cloud.google.com](https://console.cloud.google.com)
- Supabase logs: Dashboard → Logs
- Stripe events: Dashboard → Developers → Events
