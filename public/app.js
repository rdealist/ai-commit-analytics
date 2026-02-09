const state = {
  scope: 'all',
  team: '',
  project: '',
  days: 30,
  since: '',
  until: '',
  repoPaths: '',
};

const elements = {
  daysInput: document.getElementById('daysInput'),
  sinceInput: document.getElementById('sinceInput'),
  untilInput: document.getElementById('untilInput'),
  scopeSelect: document.getElementById('scopeSelect'),
  teamSelect: document.getElementById('teamSelect'),
  projectSelect: document.getElementById('projectSelect'),
  repoPathInput: document.getElementById('repoPathInput'),
  refreshBtn: document.getElementById('refreshBtn'),
  exportPdf: document.getElementById('exportPdf'),
  warnings: document.getElementById('warnings'),
  totalCommits: document.getElementById('totalCommits'),
  aiCommits: document.getElementById('aiCommits'),
  aiRatio: document.getElementById('aiRatio'),
  rangeInfo: document.getElementById('rangeInfo'),
  avgDepth: document.getElementById('avgDepth'),
  featureSkills: document.getElementById('featureSkills'),
  featureWorkflow: document.getElementById('featureWorkflow'),
  featurePrompts: document.getElementById('featurePrompts'),
  featureContext: document.getElementById('featureContext'),
  peopleTable: document.querySelector('#peopleTable tbody'),
};

let ratioChart = null;

function formatRatio(value) {
  if (!value && value !== 0) return '-';
  return `${(value * 100).toFixed(2)}%`;
}

function syncStateFromInputs() {
  state.days = parseInt(elements.daysInput.value, 10) || 30;
  state.since = elements.sinceInput.value;
  state.until = elements.untilInput.value;
  state.repoPaths = elements.repoPathInput.value.trim();
  state.team = elements.teamSelect.value;
  state.project = elements.projectSelect.value;
}

function buildQuery() {
  const params = new URLSearchParams();
  params.set('scope', state.scope);
  if (state.scope === 'team') {
    params.set('team', state.team);
  }
  if (state.scope === 'project') {
    params.set('repo', state.project);
  }

  if (state.repoPaths) {
    params.set('repoPath', state.repoPaths);
  }

  if (state.since || state.until) {
    if (state.since) params.set('since', state.since);
    if (state.until) params.set('until', state.until);
  } else {
    params.set('days', String(state.days || 30));
  }

  return params.toString();
}

async function loadCatalog() {
  const res = await fetch('/api/catalog');
  const data = await res.json();

  elements.teamSelect.innerHTML = '';
  if (data.teams.length === 0) {
    const option = document.createElement('option');
    option.value = '';
    option.textContent = '无团队配置';
    elements.teamSelect.appendChild(option);
  } else {
    data.teams.forEach(team => {
      const option = document.createElement('option');
      option.value = team.name;
      option.textContent = team.name;
      elements.teamSelect.appendChild(option);
    });
  }

  elements.projectSelect.innerHTML = '';
  if (data.repos.length === 0) {
    const option = document.createElement('option');
    option.value = '';
    option.textContent = '无仓库配置';
    elements.projectSelect.appendChild(option);
  } else {
    data.repos.forEach(repo => {
      const option = document.createElement('option');
      option.value = repo.name;
      option.textContent = repo.name;
      elements.projectSelect.appendChild(option);
    });
  }

  state.team = data.teams[0]?.name || '';
  state.project = data.repos[0]?.name || '';
  elements.teamSelect.value = state.team;
  elements.projectSelect.value = state.project;
}

function updateScopeControls() {
  const isTeam = state.scope === 'team';
  const isProject = state.scope === 'project';
  const hasRepoPath = Boolean(state.repoPaths && state.repoPaths.trim());
  elements.teamSelect.disabled = !isTeam || hasRepoPath;
  elements.projectSelect.disabled = !isProject || hasRepoPath;

  const teamOption = elements.scopeSelect.querySelector('option[value="team"]');
  const projectOption = elements.scopeSelect.querySelector('option[value="project"]');
  if (teamOption) teamOption.disabled = hasRepoPath;
  if (projectOption) projectOption.disabled = hasRepoPath;
}

function updateWarnings(warnings) {
  if (!warnings || warnings.length === 0) {
    elements.warnings.textContent = '';
    return;
  }
  elements.warnings.textContent = `注意: ${warnings.join(' | ')}`;
}

function updateSummary(meta) {
  elements.totalCommits.textContent = meta.commitCount;
  elements.aiCommits.textContent = meta.aiCommitCount;
  elements.aiRatio.textContent = formatRatio(meta.aiCommitRatio);
  elements.rangeInfo.textContent = `${meta.since.slice(0, 10)} ~ ${meta.until.slice(0, 10)}`;
  updateWarnings(meta.warnings);
}

function updateTotals(totals) {
  if (!totals || !totals.featureCounts) return;
  elements.avgDepth.textContent = totals.avgDepthScore !== null && totals.avgDepthScore !== undefined
    ? totals.avgDepthScore.toFixed(2)
    : '-';
  elements.featureSkills.textContent = totals.featureCounts.skills;
  elements.featureWorkflow.textContent = totals.featureCounts.workflow;
  elements.featurePrompts.textContent = totals.featureCounts.prompts;
  elements.featureContext.textContent = totals.featureCounts.context;
}

function getTopPeople(people, limit = 10) {
  const sorted = [...people].sort((a, b) => b.stats.totalCommits - a.stats.totalCommits);
  return sorted.slice(0, limit);
}

function renderRatioChart(people) {
  const top = getTopPeople(people);
  const labels = top.map(item => item.name || item.email || 'Unknown');
  const values = top.map(item => (item.stats.aiCommitRatio || 0) * 100);

  const ctx = document.getElementById('ratioChart');
  if (ratioChart) ratioChart.destroy();

  ratioChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'AI 提交占比(%)',
        data: values,
        backgroundColor: '#1a4d7c',
      }],
    },
    options: {
      responsive: true,
      scales: {
        y: { beginAtZero: true },
      },
    },
  });
}

function renderTable(people) {
  elements.peopleTable.innerHTML = '';
  for (const person of people) {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${person.name || '-'}</td>
      <td>${person.email || '-'}</td>
      <td>${person.stats.totalCommits}</td>
      <td>${person.stats.aiCommits}</td>
      <td>${formatRatio(person.stats.aiCommitRatio)}</td>
      <td>${person.stats.avgDepthScore !== null ? person.stats.avgDepthScore.toFixed(2) : '-'}</td>
      <td>${person.stats.featureCounts.skills}</td>
      <td>${person.stats.featureCounts.workflow}</td>
      <td>${person.stats.featureCounts.prompts}</td>
      <td>${person.stats.featureCounts.context}</td>
    `;
    elements.peopleTable.appendChild(row);
  }
}

async function loadReport() {
  const query = buildQuery();
  const res = await fetch(`/api/report?${query}`);
  const data = await res.json();

  updateSummary(data.meta);
  updateTotals(data.totals);
  renderRatioChart(data.people);
  renderTable(data.people);
}

function bindEvents() {
  elements.refreshBtn.addEventListener('click', () => {
    syncStateFromInputs();
    if (state.repoPaths && state.scope !== 'all') {
      state.scope = 'all';
      elements.scopeSelect.value = 'all';
    }
    updateScopeControls();
    loadReport();
  });

  elements.scopeSelect.addEventListener('change', (event) => {
    state.scope = event.target.value;
    updateScopeControls();
    loadReport();
  });

  elements.teamSelect.addEventListener('change', (event) => {
    state.team = event.target.value;
    loadReport();
  });

  elements.projectSelect.addEventListener('change', (event) => {
    state.project = event.target.value;
    loadReport();
  });

  elements.exportPdf.addEventListener('click', () => {
    syncStateFromInputs();
    exportPdfScreenshot();
  });
}

async function exportPdfScreenshot() {
  const { jsPDF } = window.jspdf;
  const element = document.body;
  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    windowWidth: document.documentElement.scrollWidth,
    windowHeight: document.documentElement.scrollHeight,
  });
  const imgData = canvas.toDataURL('image/png');
  const orientation = canvas.width > canvas.height ? 'l' : 'p';
  const pdf = new jsPDF({
    orientation,
    unit: 'px',
    format: [canvas.width, canvas.height],
  });
  pdf.addImage(imgData, 'PNG', 0, 0, canvas.width, canvas.height);
  pdf.save('ai-commit-report.pdf');
}

async function init() {
  await loadCatalog();
  state.repoPaths = elements.repoPathInput.value.trim();
  updateScopeControls();
  bindEvents();
  loadReport();
}

init();
