import express from 'express';
import { Complaint } from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

const CATEGORIES = [
  'Water Leakage',
  'Road Damage',
  'Garbage Collection',
  'Drainage Problems',
  'Street Light Problems',
  'Electricity Issues',
  'Public Safety',
  'Sanitation',
  'Other',
];

const PRIORITIES = ['low', 'medium', 'high', 'urgent'];

const CATEGORY_KEYWORDS = {
  'Water Leakage': ['water', 'pipe', 'pipeline', 'leak', 'burst', 'tap', 'supply'],
  'Road Damage': ['road', 'pothole', 'asphalt', 'pavement', 'footpath', 'crack'],
  'Garbage Collection': ['garbage', 'trash', 'waste', 'bin', 'dump', 'rubbish'],
  'Drainage Problems': ['drain', 'drainage', 'sewer', 'sewage', 'culvert', 'overflow', 'manhole'],
  'Street Light Problems': ['street light', 'streetlight', 'lamp', 'dark', 'bulb', 'pole'],
  'Electricity Issues': ['electric', 'electricity', 'power', 'transformer', 'wire', 'cable', 'outage'],
  'Public Safety': ['safety', 'danger', 'hazard', 'accident', 'school', 'hospital', 'traffic'],
  Sanitation: ['sanitation', 'toilet', 'restroom', 'hygiene', 'mosquito', 'odor'],
};

function ruleBasedClassify(title, description) {
  const text = `${title} ${description}`.toLowerCase();
  let bestCat = 'Other';
  let bestScore = 0;

  for (const [cat, words] of Object.entries(CATEGORY_KEYWORDS)) {
    const matches = words.filter((w) => text.includes(w)).length;
    if (matches > bestScore) {
      bestScore = matches;
      bestCat = cat;
    }
  }

  let suggestedPriority = 'medium';
  if (/(burst|sparking|exposed wire|collapse|hospital|school|emergency|flood|danger|severe)/.test(text)) {
    suggestedPriority = 'urgent';
  } else if (/(broken|overflow|blocking|dark|accident|major|leaking)/.test(text)) {
    suggestedPriority = 'high';
  } else if (/(minor|small|cosmetic|request)/.test(text)) {
    suggestedPriority = 'low';
  }

  const trimmed = description.trim();
  const sentences = trimmed.split(/(?<=[.!?])\s+/).filter(Boolean);
  const summary =
    sentences.length > 2
      ? sentences.slice(0, 2).join(' ')
      : trimmed.length > 160
        ? `${trimmed.slice(0, 157)}...`
        : trimmed;

  return {
    suggestedCategory: bestCat,
    categoryConfidence: bestScore > 0 ? Math.min(0.92, 0.55 + bestScore * 0.1) : 0.4,
    suggestedPriority,
    summary,
    provider: 'rule-based',
    llmConfigured: false,
  };
}

function tokenSimilarity(a, b) {
  const setA = new Set(a.toLowerCase().split(/\W+/).filter((w) => w.length > 2));
  const setB = new Set(b.toLowerCase().split(/\W+/).filter((w) => w.length > 2));
  if (setA.size === 0 || setB.size === 0) return 0;
  let inter = 0;
  for (const w of setA) if (setB.has(w)) inter += 1;
  return inter / Math.max(setA.size, setB.size);
}

router.post('/analyze', requireAuth, async (req, res) => {
  try {
    const { title = '', description = '', category = '', latitude = null, longitude = null } = req.body || {};
    if (!title.trim() && !description.trim()) {
      return res.status(400).json({ error: 'Title or description is required.' });
    }

    let analysis;
    const geminiKey = process.env.GEMINI_API_KEY;
    if (geminiKey) {
      try {
        const prompt = `Analyze this civic issue report and reply ONLY with JSON: {"suggestedCategory": one of ${JSON.stringify(CATEGORIES)}, "categoryConfidence": 0..1, "suggestedPriority": one of ${JSON.stringify(PRIORITIES)}, "summary": "1-2 sentences"}.\nTitle: ${title}\nDescription: ${description}`;
        const gRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
            }),
          },
        );
        const gData = await gRes.json();
        const parsed = JSON.parse(gData?.candidates?.[0]?.content?.parts?.[0]?.text || '{}');
        analysis = {
          suggestedCategory: CATEGORIES.includes(parsed.suggestedCategory) ? parsed.suggestedCategory : 'Other',
          categoryConfidence: typeof parsed.categoryConfidence === 'number' ? parsed.categoryConfidence : 0.85,
          suggestedPriority: PRIORITIES.includes(parsed.suggestedPriority) ? parsed.suggestedPriority : 'medium',
          summary: typeof parsed.summary === 'string' ? parsed.summary : description.slice(0, 160),
          provider: 'gemini',
          llmConfigured: true,
        };
      } catch {
        analysis = ruleBasedClassify(title, description);
      }
    } else {
      analysis = ruleBasedClassify(title, description);
    }

    const effectiveCategory = category || analysis.suggestedCategory;
    const sixtyDaysAgo = new Date(Date.now() - 60 * 86400000);
    const openCandidates = await Complaint.find({
      status: { $nin: ['Closed', 'Rejected'] },
      created_at: { $gte: sixtyDaysAgo },
    })
      .select('complaint_code title description category status location_name latitude longitude created_at')
      .limit(100)
      .lean();

    const duplicates = openCandidates
      .map((c) => {
        const textScore = tokenSimilarity(`${title} ${description}`, `${c.title} ${c.description}`);
        const nearPin =
          typeof latitude === 'number' &&
          typeof longitude === 'number' &&
          typeof c.latitude === 'number' &&
          typeof c.longitude === 'number' &&
          Math.abs(c.latitude - latitude) < 0.005 &&
          Math.abs(c.longitude - longitude) < 0.005 &&
          c.category === effectiveCategory;

        const similarity_score = Math.max(textScore, nearPin ? 0.55 : 0);
        return {
          id: c._id.toString(),
          complaint_code: c.complaint_code,
          title: c.title,
          category: c.category,
          status: c.status,
          location_name: c.location_name,
          created_at: c.created_at,
          similarity_score,
        };
      })
      .filter((d) => d.similarity_score >= 0.25)
      .sort((a, b) => b.similarity_score - a.similarity_score)
      .slice(0, 5);

    return res.json({ ...analysis, duplicates });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/translate', requireAuth, async (req, res) => {
  try {
    const text = String(req.body?.text || '').trim();
    const targetLanguage = req.body?.targetLanguage === 'ta' ? 'ta' : 'en';
    if (!text) return res.status(400).json({ error: 'Text is required.' });

    const googleKey = process.env.GOOGLE_TRANSLATE_API_KEY;
    const geminiKey = process.env.GEMINI_API_KEY;
    const customUrl = process.env.TRANSLATION_API_URL;

    if (googleKey) {
      const r = await fetch(`https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(googleKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: text, target: targetLanguage, format: 'text' }),
      });
      const data = await r.json();
      const translatedText = data?.data?.translations?.[0]?.translatedText;
      if (translatedText) return res.json({ translatedText, configured: true, provider: 'google-translate' });
    }

    if (geminiKey) {
      const langLabel = targetLanguage === 'ta' ? 'Tamil' : 'English';
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `Translate into ${langLabel}. Return ONLY the translated text:\n\n${text}` }] }],
          }),
        },
      );
      const data = await r.json();
      const translatedText = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (translatedText) return res.json({ translatedText, configured: true, provider: 'gemini-translate' });
    }

    if (customUrl) {
      const r = await fetch(customUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          q: text,
          source: targetLanguage === 'ta' ? 'en' : 'ta',
          target: targetLanguage,
          format: 'text',
          api_key: process.env.TRANSLATION_API_KEY || undefined,
        }),
      });
      const data = await r.json();
      if (data?.translatedText) return res.json({ translatedText: data.translatedText, configured: true, provider: 'custom' });
    }

    return res.json({
      translatedText: null,
      configured: false,
      message: 'Translation API is not configured. Set GOOGLE_TRANSLATE_API_KEY, GEMINI_API_KEY, or TRANSLATION_API_URL in server/.env.',
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
