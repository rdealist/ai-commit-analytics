const AI_DEPTH_LABELS = ['None', 'Low', 'Medium', 'High', 'Full'];
const AI_DEPTH_MAP = {
  None: 0,
  Low: 1,
  Medium: 2,
  High: 3,
  Full: 4,
};

function normalizeDepthLabel(value) {
  if (!value) return null;
  const label = value.toString().trim();
  for (const key of AI_DEPTH_LABELS) {
    if (key.toLowerCase() === label.toLowerCase()) {
      return key;
    }
  }
  return null;
}

function normalizeFeature(value) {
  const v = value.toLowerCase();
  if (v.startsWith('skill')) return 'skills';
  if (v.startsWith('workflow')) return 'workflow';
  if (v.startsWith('prompt')) return 'prompts';
  if (v.startsWith('context')) return 'context';
  return null;
}

function parseAiInfo(body) {
  if (!body) return { found: false, data: null };
  const lines = body.split(/\r?\n/);
  const startIndex = lines.findIndex(line => line.trim().toLowerCase() === 'ai-info:');
  if (startIndex === -1) return { found: false, data: null };

  const data = {
    agents: [],
    sessions: null,
    involvement: null,
    depthLabel: null,
    depthScore: null,
    features: [],
    skills: [],
    promptSummary: null,
  };

  for (let i = startIndex + 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) break;
    if (!/^\s{2,}/.test(line)) break;

    const match = line.match(/^\s{2,}([^:]+):\s*(.*)$/);
    if (!match) continue;

    const key = match[1].trim().toLowerCase();
    const value = match[2].trim();

    if (key === 'agents') {
      data.agents = value ? value.split(',').map(v => v.trim()).filter(Boolean) : [];
    } else if (key === 'sessions') {
      const n = parseInt(value, 10);
      data.sessions = Number.isFinite(n) ? n : null;
    } else if (key === 'involvement') {
      const n = parseInt(value.replace('%', ''), 10);
      data.involvement = Number.isFinite(n) ? n : null;
    } else if (key === 'depth') {
      const label = normalizeDepthLabel(value.split(' ')[0]);
      data.depthLabel = label;
      data.depthScore = label ? AI_DEPTH_MAP[label] : null;
    } else if (key === 'features') {
      const items = value.split(',').map(v => v.trim()).filter(Boolean);
      const normalized = items.map(normalizeFeature).filter(Boolean);
      data.features = Array.from(new Set(normalized));
    } else if (key === 'skills') {
      data.skills = value ? value.split(',').map(v => v.trim()).filter(Boolean) : [];
    } else if (key === 'prompt') {
      data.promptSummary = value || null;
    }
  }

  return { found: true, data };
}

function detectAiFromSubject(subject, rules = {}) {
  const treatAiTypeAsAI = rules.treatAiTypeAsAI !== false;
  const text = (subject || '').trim();
  const hasRobot = text.includes('🤖');

  const cleaned = text.replace(/^[\p{Emoji}\s]+/u, '').trim();
  const typeMatch = cleaned.match(/^([a-zA-Z]+)(\(|!|:)/);
  const type = typeMatch ? typeMatch[1].toLowerCase() : null;
  const aiType = type === 'ai';

  const aiUsedByType = treatAiTypeAsAI && (aiType || hasRobot);
  return { aiType, aiUsedByType };
}

module.exports = {
  AI_DEPTH_LABELS,
  AI_DEPTH_MAP,
  parseAiInfo,
  detectAiFromSubject,
};
