const fs = require('fs');
const path = require('path');
const dayjs = require('dayjs');

function readJson(filePath) {
  if (!fs.existsSync(filePath)) return null;
  const raw = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(raw);
}

function loadConfig(baseDir) {
  const configPath = path.join(baseDir, 'config', 'config.json');
  const samplePath = path.join(baseDir, 'config', 'config.sample.json');
  const config = readJson(configPath) || readJson(samplePath) || {};
  return { config, configPath, samplePath };
}

function parseDateRange(query, config) {
  const days = parseInt(query.days, 10);
  const rangeDays = Number.isFinite(days) && days > 0 ? days : (config.defaultRangeDays || 30);

  let since = query.since ? dayjs(query.since) : null;
  let until = query.until ? dayjs(query.until) : null;

  if (!since) {
    since = dayjs().subtract(rangeDays, 'day');
  }
  if (!until) {
    until = dayjs();
  }

  return {
    since: since.toISOString(),
    until: until.toISOString(),
    days: rangeDays,
  };
}

function safeLower(str) {
  return (str || '').toString().trim().toLowerCase();
}

function uniq(arr) {
  return Array.from(new Set(arr));
}

function byNumberDesc(a, b) {
  return b - a;
}

module.exports = {
  loadConfig,
  parseDateRange,
  safeLower,
  uniq,
  byNumberDesc,
};
