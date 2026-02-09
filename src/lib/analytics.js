const path = require('path');
const { parseAiInfo, detectAiFromSubject, AI_DEPTH_LABELS, AI_DEPTH_MAP } = require('./parse-ai-info');
const { getCommits, getRepoRoot } = require('./git');
const { safeLower, uniq } = require('./utils');

function resolveRepos(config) {
  const warnings = [];
  const repos = [];
  const repoIndex = new Map();

  const list = Array.isArray(config.repos) ? config.repos : [];
  for (const entry of list) {
    const repoPath = entry?.path;
    if (!repoPath) {
      warnings.push('存在未配置 path 的 repo 条目，已跳过。');
      continue;
    }

    const root = getRepoRoot(repoPath);
    if (!root) {
      warnings.push(`仓库不可用或非 git 仓库，已跳过: ${repoPath}`);
      continue;
    }

    const name = entry.name || path.basename(root);
    const repo = { name, path: root };
    repos.push(repo);
    repoIndex.set(name, repo);
    repoIndex.set(root, repo);
  }

  return { repos, repoIndex, warnings };
}

function resolveTeams(config, repoIndex) {
  const teams = [];
  const warnings = [];
  const list = Array.isArray(config.teams) ? config.teams : [];

  for (const entry of list) {
    const name = entry?.name;
    const repoKeys = Array.isArray(entry?.repos) ? entry.repos : [];
    if (!name) {
      warnings.push('存在未配置 name 的 team 条目，已跳过。');
      continue;
    }
    const repos = [];
    for (const key of repoKeys) {
      const repo = repoIndex.get(key);
      if (repo) {
        repos.push(repo);
      } else {
        warnings.push(`团队 ${name} 的仓库未找到: ${key}`);
      }
    }
    teams.push({ name, repos: uniq(repos) });
  }

  return { teams, warnings };
}

function normalizePerson(authorName, authorEmail, config) {
  const peopleConfig = config.people || {};
  const aliases = Array.isArray(peopleConfig.aliases) ? peopleConfig.aliases : [];
  const emailLower = safeLower(authorEmail);
  const nameLower = safeLower(authorName);

  let canonicalName = authorName || 'Unknown';
  let canonicalEmail = authorEmail || '';

  for (const alias of aliases) {
    const matchEmail = (alias.matchEmail || []).map(safeLower);
    const matchName = (alias.matchName || []).map(safeLower);
    const emailMatched = emailLower && matchEmail.includes(emailLower);
    const nameMatched = nameLower && matchName.includes(nameLower);

    if (emailMatched || nameMatched) {
      canonicalName = alias.canonicalName || canonicalName;
      canonicalEmail = alias.canonicalEmail || canonicalEmail;
      break;
    }
  }

  const groupBy = (peopleConfig.groupBy || 'email').toLowerCase();
  let key = canonicalEmail || canonicalName || 'unknown';
  if (groupBy === 'name') {
    key = canonicalName || canonicalEmail || 'unknown';
  } else if (groupBy === 'name-email') {
    key = `${canonicalName || 'Unknown'} <${canonicalEmail || 'unknown'}>`;
  }

  return { key, name: canonicalName, email: canonicalEmail };
}

function createStats() {
  return {
    totalCommits: 0,
    aiCommits: 0,
    aiTypeCommits: 0,
    involvementSum: 0,
    involvementCount: 0,
    depthScoreSum: 0,
    depthScoreCount: 0,
    depthDistribution: {
      None: 0,
      Low: 0,
      Medium: 0,
      High: 0,
      Full: 0,
      Unknown: 0,
    },
    featureCounts: {
      skills: 0,
      workflow: 0,
      prompts: 0,
      context: 0,
    },
    skillCounts: {},
  };
}

function applyCommit(stats, commit) {
  stats.totalCommits += 1;

  if (commit.ai.used) {
    stats.aiCommits += 1;

    if (commit.ai.involvement !== null) {
      stats.involvementSum += commit.ai.involvement;
      stats.involvementCount += 1;
    }

    let depthLabel = commit.ai.depthLabel;
    let depthScore = commit.ai.depthScore;
    if (!depthLabel && depthScore !== null && depthScore !== undefined) {
      depthLabel = AI_DEPTH_LABELS[depthScore] || null;
    }
    if (!depthLabel) {
      depthLabel = 'Unknown';
    }
    if (stats.depthDistribution[depthLabel] !== undefined) {
      stats.depthDistribution[depthLabel] += 1;
    } else {
      stats.depthDistribution.Unknown += 1;
    }

    if (depthScore !== null && depthScore !== undefined) {
      stats.depthScoreSum += depthScore;
      stats.depthScoreCount += 1;
    }

    for (const feature of commit.ai.features) {
      if (stats.featureCounts[feature] !== undefined) {
        stats.featureCounts[feature] += 1;
      }
    }

    for (const skill of commit.ai.skills) {
      stats.skillCounts[skill] = (stats.skillCounts[skill] || 0) + 1;
    }
  }

  if (commit.ai.aiTypeCommit) {
    stats.aiTypeCommits += 1;
  }
}

function finalizeStats(stats) {
  const aiCommitRatio = stats.totalCommits > 0 ? stats.aiCommits / stats.totalCommits : 0;
  const avgInvolvement = stats.involvementCount > 0 ? stats.involvementSum / stats.involvementCount : null;
  const avgDepthScore = stats.depthScoreCount > 0 ? stats.depthScoreSum / stats.depthScoreCount : null;

  return {
    ...stats,
    aiCommitRatio,
    aiCommitCoverage: aiCommitRatio,
    avgInvolvement,
    avgDepthScore,
  };
}

function analyzeCommits(commits, config) {
  const peopleMap = new Map();
  const projectMap = new Map();
  const totalStats = createStats();

  for (const commit of commits) {
    applyCommit(totalStats, commit);

    const person = normalizePerson(commit.authorName, commit.authorEmail, config);
    if (!peopleMap.has(person.key)) {
      peopleMap.set(person.key, {
        key: person.key,
        name: person.name,
        email: person.email,
        stats: createStats(),
      });
    }
    applyCommit(peopleMap.get(person.key).stats, commit);

    const repoKey = commit.repo.name;
    if (!projectMap.has(repoKey)) {
      projectMap.set(repoKey, {
        name: commit.repo.name,
        path: commit.repo.path,
        stats: createStats(),
      });
    }
    applyCommit(projectMap.get(repoKey).stats, commit);
  }

  const people = Array.from(peopleMap.values()).map(item => ({
    ...item,
    stats: finalizeStats(item.stats),
  }));

  const projects = Array.from(projectMap.values()).map(item => ({
    ...item,
    stats: finalizeStats(item.stats),
  }));

  const totals = finalizeStats(totalStats);

  people.sort((a, b) => b.stats.totalCommits - a.stats.totalCommits);
  projects.sort((a, b) => b.stats.totalCommits - a.stats.totalCommits);

  return { people, projects, totals };
}

function buildCommitObject(rawCommit, repo, config) {
  const aiInfo = parseAiInfo(rawCommit.body);
  const subjectDetection = detectAiFromSubject(rawCommit.subject, config.rules || {});
  const aiUsed = aiInfo.found || subjectDetection.aiUsedByType;

  return {
    ...rawCommit,
    repo,
    ai: {
      used: aiUsed,
      aiTypeCommit: subjectDetection.aiType,
      involvement: aiInfo.data?.involvement ?? null,
      depthLabel: aiInfo.data?.depthLabel ?? null,
      depthScore: aiInfo.data?.depthScore ?? null,
      features: aiInfo.data?.features || [],
      skills: aiInfo.data?.skills || [],
      agents: aiInfo.data?.agents || [],
      sessions: aiInfo.data?.sessions ?? null,
    },
  };
}

function loadCommitsForRepos(repos, range, config) {
  const commits = [];
  for (const repo of repos) {
    const rawCommits = getCommits(repo.path, range);
    for (const rawCommit of rawCommits) {
      commits.push(buildCommitObject(rawCommit, repo, config));
    }
  }
  return commits;
}

function filterCommits(commits, repoNames) {
  if (!repoNames || repoNames.length === 0) return commits;
  const repoSet = new Set(repoNames);
  return commits.filter(commit => repoSet.has(commit.repo.name));
}

function buildTeamStats(commits, teams, config) {
  const teamStats = [];
  for (const team of teams) {
    const repoNames = team.repos.map(repo => repo.name);
    const teamCommits = filterCommits(commits, repoNames);
    const { people, projects, totals } = analyzeCommits(teamCommits, config);
    teamStats.push({
      name: team.name,
      repos: team.repos.map(repo => ({ name: repo.name, path: repo.path })),
      people,
      projects,
      totals,
    });
  }
  return teamStats;
}

module.exports = {
  resolveRepos,
  resolveTeams,
  analyzeCommits,
  loadCommitsForRepos,
  filterCommits,
  buildTeamStats,
};
