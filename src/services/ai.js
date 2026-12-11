import { apiRequest } from '@/lib/api';

const LOCAL_KEYWORDS = {
  'Water Leakage': ['water', 'pipe', 'pipeline', 'leak', 'burst', 'tap', 'supply'],
  'Road Damage': ['road', 'pothole', 'asphalt', 'pavement', 'footpath', 'crack'],
  'Garbage Collection': ['garbage', 'trash', 'waste', 'bin', 'dump', 'rubbish'],
  'Drainage Problems': ['drain', 'drainage', 'sewer', 'sewage', 'culvert', 'overflow', 'manhole'],
  'Street Light Problems': ['street light', 'streetlight', 'lamp', 'dark', 'bulb', 'pole'],
  'Electricity Issues': ['electric', 'electricity', 'power', 'transformer', 'wire', 'cable', 'outage'],
  'Public Safety': ['safety', 'danger', 'hazard', 'accident', 'school', 'hospital', 'traffic'],
  Sanitation: ['sanitation', 'toilet', 'restroom', 'hygiene', 'mosquito', 'odor'],
  Other: [],
};

export function localHeuristicAnalyze(title, description) {
  const text = `${title} ${description}`.toLowerCase();
  let bestCat = 'Other';
  let bestScore = 0;

  for (const [cat, words] of Object.entries(LOCAL_KEYWORDS)) {
    const score = words.filter((w) => text.includes(w)).length;
    if (score > bestScore) {
      bestScore = score;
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
    categoryConfidence: bestScore > 0 ? Math.min(0.9, 0.55 + bestScore * 0.1) : 0.4,
    suggestedPriority,
    summary,
    provider: 'rule-based-fallback',
    llmConfigured: false,
  };
}

export async function analyzeComplaintWithAi(params) {
  try {
    return await apiRequest('/api/ai/analyze', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  } catch {
    return {
      ...localHeuristicAnalyze(params.title, params.description),
      duplicates: [],
    };
  }
}

export async function translateComplaintText(text, targetLanguage) {
  try {
    return await apiRequest('/api/ai/translate', {
      method: 'POST',
      body: JSON.stringify({ text, targetLanguage }),
    });
  } catch (err) {
    return {
      translatedText: null,
      configured: false,
      message: err instanceof Error ? err.message : 'Translation service unreachable.',
    };
  }
}
