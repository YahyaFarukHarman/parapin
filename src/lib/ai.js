const SYSTEM_PROMPT = `Sen bir kişisel finans asistanısın. Kullanıcının doğal dildeki mesajından harcama veya gelir bilgisini çıkar.

Aşağıdaki JSON formatında yanıt ver, başka hiçbir metin ekleme:

{
  "type": "gider" | "gelir",
  "amount": sayı (TL cinsinden, sadece rakam),
  "category": "uygun kategori adı",
  "title": "kısa başlık",
  "description": "açıklama (opsiyonel)"
}

Kategoriler:
- Gider: Market, Yeme İçme, Ulaşım, Faturalar, Sağlık, Eğlence, Alışveriş, Eğitim, Kira, Diğer
- Gelir: Maaş, Freelance, Yatırım, Hediye, Diğer

Eğer mesaj bir finansal işlem değilse, sadece sohbet ise:
{"type": "chat", "content": "Yanıtın"}

Eğer mesajı anlamadıysan:
{"type": "error", "content": "Açıklama"}`

function extractAmount(text) {
  const match = text.match(/(\d+[.,]?\d*)\s*(tl|lira|₺)/i)
  if (match) return parseFloat(match[1].replace(',', '.'))
  const numMatch = text.match(/(\d+[.,]?\d*)/)
  return numMatch ? parseFloat(numMatch[1].replace(',', '.')) : null
}

function guessType(text) {
  const incomeWords = /yattı|geldi|maaş|ödendi|kira\s+ödendi|iade|bonus|prim/i
  if (incomeWords.test(text)) return 'gelir'
  return 'gider'
}

function guessCategory(text, type) {
  const lower = text.toLowerCase()
  if (type === 'gelir') {
    if (lower.includes('maaş') || lower.includes('maas')) return 'Maaş'
    if (lower.includes('freelance') || lower.includes('iş')) return 'Freelance'
    if (
      lower.includes('yatırım') ||
      lower.includes('faiz') ||
      lower.includes('temettü')
    )
      return 'Yatırım'
    if (lower.includes('hediye')) return 'Hediye'
    return 'Diğer'
  }

  if (
    lower.includes('market') ||
    lower.includes('bim') ||
    lower.includes('a101') ||
    lower.includes('şok') ||
    lower.includes('migros') ||
    lower.includes('carrefour')
  )
    return 'Market'
  if (
    lower.includes('yemek') ||
    lower.includes('restoran') ||
    lower.includes('kafe') ||
    lower.includes('cafe') ||
    lower.includes('lokanta') ||
    lower.includes('kahve')
  )
    return 'Yeme İçme'
  if (
    lower.includes('ulaşım') ||
    lower.includes('taksi') ||
    lower.includes('otobüs') ||
    lower.includes('metro') ||
    lower.includes('benzin') ||
    lower.includes('akaryakıt') ||
    lower.includes('yakıt')
  )
    return 'Ulaşım'
  if (
    lower.includes('fatura') ||
    lower.includes('elektrik') ||
    lower.includes('su') ||
    lower.includes('doğalgaz') ||
    lower.includes('telefon') ||
    lower.includes('internet')
  )
    return 'Faturalar'
  if (
    lower.includes('sağlık') ||
    lower.includes('hastane') ||
    lower.includes('ilaç') ||
    lower.includes('eczane') ||
    lower.includes('doktor')
  )
    return 'Sağlık'
  if (
    lower.includes('eğlence') ||
    lower.includes('sinema') ||
    lower.includes('tiyatro') ||
    lower.includes('konser') ||
    lower.includes('oyun')
  )
    return 'Eğlence'
  if (
    lower.includes('alışveriş') ||
    lower.includes('giyim') ||
    lower.includes('ayakkabı') ||
    lower.includes('kıyafet')
  )
    return 'Alışveriş'
  if (
    lower.includes('eğitim') ||
    lower.includes('kurs') ||
    lower.includes('kitap') ||
    lower.includes('okul') ||
    lower.includes('ders')
  )
    return 'Eğitim'
  if (lower.includes('kira') || lower.includes('kirası')) return 'Kira'
  return 'Diğer'
}

function extractTitle(text, type) {
  const clean = text
    .replace(/(\d+[.,]?\d*)\s*(tl|lira|₺)/gi, '')
    .replace(/yaptım|ettim|harcadım|verdim|ödedim|gönderdim|yatırdım/gi, '')
    .replace(/yaz|yazdım|şu kadar/gi, '')
    .trim()

  if (clean.length < 3) {
    return type === 'gelir' ? 'Gelir' : 'Harcama'
  }
  return clean.charAt(0).toUpperCase() + clean.slice(1, 50)
}

function fallbackParse(text) {
  const amount = extractAmount(text)
  if (!amount)
    return {
      type: 'chat',
      content:
        'Ne kadar harcadığını veya kazandığını belirtmedin. Örnek: "Bim\'den 850 TL alışveriş yaptım"'
    }

  const type = guessType(text)
  const category = guessCategory(text, type)

  return {
    type,
    amount,
    category,
    title: extractTitle(text, type),
    description: text.slice(0, 200)
  }
}

export const OPENROUTER_DEFAULT = 'https://openrouter.ai/api/v1'

const BUDGET_ANALYSIS_PROMPT = `Sen bir kişisel finans analistisin. Kullanıcının aylık harcamalarını bütçesine göre değerlendiriyorsun.

Görevin:
1. Toplam harcamayı bütçeyle karşılaştır
2. Her kategori için bu ayki harcamayı önceki ayların ortalamasıyla karşılaştır
3. Tek seferlik (bir kereye mahsus) harcamaları tespit et (başlık ve tutardan anla)
4. Eğer tek seferlik harcamalar çıkarıldığında bütçe aşılmıyorsa bu düşük risk demektir
5. Eğer tekrarlayan harcamalar (yemek, market, faturalar, ulaşım) normalden fazlaysa bu yüksek risk demektir

Risk puanı (1-5):
1 = Çok düşük — sadece tek seferlik harcamalar yüzünden ufak aşım
2 = Düşük — tek seferlik harcamalar var, recurring kısmen etkilemiş
3 = Orta — hem tek seferlik hem recurring katkıda bulunmuş
4 = Yüksek — recurring harcamalar belirgin şekilde artmış
5 = Kritik — recurring harcamalar çok yüksek, yapısal bütçe sorunu var

Sadece JSON formatında yanıt ver, başka hiçbir metin ekleme:
{
  "riskScore": 1-5,
  "summary": "Bir cümlelik özet",
  "details": "Detaylı analiz (2-3 cümle)",
  "oneTimeExpenses": ["başlık1", "başlık2"],
  "oneTimeTotal": tek_seferlik_toplam_tutar,
  "hasStructuralIssue": true/false,
  "recommendation": "Bütçe önerisi"
}`

async function callLLM(
  text,
  apiKey,
  model,
  baseUrl,
  systemPrompt = SYSTEM_PROMPT
) {
  const url = `${baseUrl.replace(/\/$/, '')}/chat/completions`

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey}`
  }

  if (baseUrl.includes('openrouter.ai')) {
    headers['HTTP-Referer'] = window.location.origin
    headers['X-Title'] = 'Parapin'
  }

  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: model || 'google/gemini-2.5-flash-lite',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: text }
      ],
      temperature: 0.1,
      max_tokens: 500
    })
  })

  if (!response.ok) {
    const err = await response.text()
    throw new Error(`AI API hatası (${response.status}): ${err}`)
  }

  const data = await response.json()
  const content = data.choices?.[0]?.message?.content?.trim()

  if (!content) throw new Error('AI yanıt vermedi')

  const start = content.indexOf('{')
  const end = content.lastIndexOf('}')
  const jsonStr =
    start !== -1 && end !== -1 ? content.slice(start, end + 1) : content

  try {
    return JSON.parse(jsonStr)
  } catch {
    throw new Error('AI yanıtı ayrıştırılamadı')
  }
}

export async function analyzeBudget(
  transactions,
  budgets,
  monthKey,
  {
    apiKey = '',
    model = 'google/gemini-2.5-flash-lite',
    baseUrl = OPENROUTER_DEFAULT
  } = {}
) {
  if (!apiKey) {
    return {
      riskScore: 0,
      summary: 'AI API anahtarı ayarlanmamış.',
      details: 'Ayarlar sayfasından API anahtarını girin.',
      oneTimeExpenses: [],
      oneTimeTotal: 0,
      hasStructuralIssue: false,
      recommendation: 'Ayarlar > AI Ayarları bölümünden API anahtarını ekleyin.'
    }
  }

  const [yearStr, monthStr] = monthKey.split('-')
  const year = parseInt(yearStr)
  const month = parseInt(monthStr) - 1

  const currentExpenses = transactions.filter((t) => {
    const d = new Date(t.date)
    return (
      d.getMonth() === month && d.getFullYear() === year && t.type === 'gider'
    )
  })

  const prevData = {}
  const prevCount = {}
  transactions.forEach((t) => {
    if (t.type !== 'gider') return
    const d = new Date(t.date)
    const txYear = d.getFullYear()
    const txMonth = d.getMonth()
    if (txYear < year || (txYear === year && txMonth < month)) {
      const diff = (year - txYear) * 12 + (month - txMonth)
      if (diff >= 1 && diff <= 3) {
        prevData[t.category] = (prevData[t.category] || 0) + t.amount
        prevCount[t.category] = (prevCount[t.category] || 0) + 1
      }
    }
  })

  const prevAverages = {}
  Object.entries(prevData).forEach(([cat, total]) => {
    prevAverages[cat] = Math.round(total / prevCount[cat])
  })

  const currentLines = currentExpenses
    .map((t) => `- ${t.category}: ${t.amount} TL (${t.title})`)
    .join('\n')

  const totalExpense = currentExpenses.reduce((s, t) => s + t.amount, 0)
  const monthBudget = budgets?.[monthKey] ?? 0

  const histLines = Object.entries(prevAverages)
    .map(([cat, avg]) => `- ${cat}: ~${avg} TL/ay`)
    .join('\n')

  const prompt = [
    `Ay: ${monthKey}`,
    `Bütçe: ${monthBudget} TL`,
    `Toplam Harcama: ${totalExpense} TL`,
    '',
    'Bu ayki harcamalar:',
    currentLines || '(harcama yok)',
    '',
    'Önceki ayların kategori ortalamaları (son 3 ay):',
    histLines || '(geçmiş veri yok)',
    '',
    'Analizi yap ve sadece JSON döndür.'
  ].join('\n')

  try {
    return await callLLM(prompt, apiKey, model, baseUrl, BUDGET_ANALYSIS_PROMPT)
  } catch (err) {
    console.warn('Bütçe analizi AI hatası:', err.message)
    return {
      riskScore: 0,
      summary: 'Analiz sırasında hata oluştu.',
      details: err.message,
      oneTimeExpenses: [],
      oneTimeTotal: 0,
      hasStructuralIssue: false,
      recommendation: 'Lütfen daha sonra tekrar dene.'
    }
  }
}

export async function parseTransaction(
  text,
  {
    apiKey = '',
    model = 'google/gemini-2.5-flash-lite',
    baseUrl = OPENROUTER_DEFAULT
  } = {}
) {
  if (apiKey) {
    try {
      return await callLLM(text, apiKey, model, baseUrl)
    } catch (err) {
      console.warn('AI API hatası, regex fallback kullanılıyor:', err.message)
      return fallbackParse(text)
    }
  }

  return fallbackParse(text)
}
