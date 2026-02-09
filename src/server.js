const path = require('path');
const express = require('express');
const { loadConfig, parseDateRange, uniq } = require('./lib/utils');
const { resolveRepos, resolveTeams, loadCommitsForRepos, analyzeCommits, buildTeamStats, filterCommits } = require('./lib/analytics');

const app = express();
const baseDir = path.resolve(__dirname, '..');

const cache = new Map();
const CACHE_TTL_MS = 60 * 1000;

function loadContext() {
  const { config, configPath, samplePath } = loadConfig(baseDir);
  const { repos, repoIndex, warnings: repoWarnings } = resolveRepos(config);
  const { teams, warnings: teamWarnings } = resolveTeams(config, repoIndex);
  const warnings = [...repoWarnings, ...teamWarnings];

  return {
    config,
    repos,
    teams,
    warnings,
    configPath,
    samplePath,
  };
}

function getCacheKey(range, repos, rules) {
  const repoKeys = repos.map(repo => repo.path).sort();
  return JSON.stringify({ range, repoKeys, rules });
}

function getAllCommits(range, context) {
  const key = getCacheKey(range, context.repos, context.config.rules || {});
  const now = Date.now();
  const cached = cache.get(key);
  if (cached && now - cached.timestamp < CACHE_TTL_MS) {
    return cached.data;
  }

  const commits = loadCommitsForRepos(context.repos, range, context.config);
  const data = { commits, generatedAt: new Date().toISOString() };
  cache.set(key, { timestamp: now, data });
  return data;
}

function parseRepoPaths(value) {
  if (!value) return [];
  const list = Array.isArray(value) ? value : [value];
  const flat = list.join(',').split(/[,\\n]/);
  const cleaned = flat.map(item => item.trim()).filter(Boolean);
  return uniq(cleaned);
}

function buildReport(range, scope, repoPaths = []) {
  const context = loadContext();

  let activeRepos = context.repos;
  let activeTeams = context.teams;
  let warnings = context.warnings;

  if (repoPaths.length > 0) {
    const entries = repoPaths.map(repoPath => ({ path: repoPath }));
    const { repos, repoIndex, warnings: repoWarnings } = resolveRepos({ repos: entries });
    const { teams, warnings: teamWarnings } = resolveTeams(context.config, repoIndex);
    activeRepos = repos;
    activeTeams = teams;
    warnings = [
      '已使用页面输入仓库，仅统计输入仓库范围。',
      ...repoWarnings,
      ...teamWarnings,
    ];
  }

  const { commits, generatedAt } = getAllCommits(range, { ...context, repos: activeRepos });

  let scopeCommits = commits;
  let scopeRepos = activeRepos;
  let scopeTeams = activeTeams;
  let scopeLabel = 'all';

  if (scope?.type === 'project') {
    scopeLabel = scope.value || 'project';
    scopeCommits = filterCommits(commits, [scope.value]);
    scopeRepos = context.repos.filter(repo => repo.name === scope.value);
    scopeTeams = [];
  } else if (scope?.type === 'team') {
    scopeLabel = scope.value || 'team';
    const team = context.teams.find(item => item.name === scope.value);
    const repoNames = team ? team.repos.map(repo => repo.name) : [];
    scopeCommits = filterCommits(commits, repoNames);
    scopeRepos = team ? team.repos : [];
    scopeTeams = team ? [team] : [];
  }

  const { people, projects, totals } = analyzeCommits(scopeCommits, context.config);
  const teams = scope?.type === 'all' || !scope?.type
    ? buildTeamStats(commits, activeTeams, context.config)
    : buildTeamStats(scopeCommits, scopeTeams, context.config);

  const meta = {
    generatedAt,
    since: range.since,
    until: range.until,
    days: range.days,
    repoCount: scopeRepos.length,
    commitCount: scopeCommits.length,
    aiCommitCount: totals.aiCommits,
    aiCommitRatio: totals.aiCommitRatio,
    scope: scopeLabel,
    warnings,
  };

  return { meta, totals, people, projects, teams };
}

app.use(express.json());
app.use('/', express.static(path.join(baseDir, 'public')));

app.get('/api/catalog', (req, res) => {
  const context = loadContext();
  res.json({
    repos: context.repos.map(repo => ({ name: repo.name, path: repo.path })),
    teams: context.teams.map(team => ({ name: team.name, repos: team.repos.map(repo => repo.name) })),
    warnings: context.warnings,
  });
});

app.get('/api/report', (req, res) => {
  const context = loadContext();
  const range = parseDateRange(req.query, context.config);
  const repoPaths = parseRepoPaths(req.query.repoPath);
  const scopeType = (req.query.scope || 'all').toLowerCase();
  const scopeValue = req.query.team || req.query.repo || '';
  const scope = {
    type: scopeType === 'team' ? 'team' : scopeType === 'project' ? 'project' : 'all',
    value: scopeValue,
  };

  const report = buildReport(range, scope, repoPaths);
  res.json(report);
});


const context = loadContext();
const port = context.config.server?.port || 4177;
app.listen(port, () => {
  console.log(`AI Commit Analytics running at http://localhost:${port}`);
  if (context.configPath) {
    console.log(`Using config: ${context.configPath}`);
  } else {
    console.log(`Using sample config: ${context.samplePath}`);
  }
});
