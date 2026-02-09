const ExcelJS = require('exceljs');

function formatRatio(value) {
  if (value === null || value === undefined) return '';
  return `${(value * 100).toFixed(2)}%`;
}

function formatDepthDistribution(dist) {
  if (!dist) return '';
  return Object.entries(dist)
    .map(([key, val]) => `${key}:${val}`)
    .join(' ');
}

function addSheet(workbook, title, rows) {
  const sheet = workbook.addWorksheet(title);
  if (rows.length === 0) {
    sheet.addRow(['(无数据)']);
    return;
  }
  const columns = Object.keys(rows[0]).map(key => ({ header: key, key }));
  sheet.columns = columns;
  for (const row of rows) {
    sheet.addRow(row);
  }
}

async function buildWorkbook(report) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'ai-commit-analytics';

  const overviewRows = [
    {
      '生成时间': report.meta.generatedAt,
      '时间范围(起)': report.meta.since,
      '时间范围(止)': report.meta.until,
      '仓库数量': report.meta.repoCount,
      '提交总数': report.meta.commitCount,
      'AI提交数': report.meta.aiCommitCount,
      'AI提交覆盖率': formatRatio(report.meta.aiCommitRatio),
    },
  ];
  addSheet(workbook, 'Overview', overviewRows);

  const peopleRows = report.people.map(person => ({
    '人员': person.name,
    '邮箱': person.email,
    '提交总数': person.stats.totalCommits,
    'AI提交数': person.stats.aiCommits,
    'AI提交占比': formatRatio(person.stats.aiCommitRatio),
    'AI提交覆盖率': formatRatio(person.stats.aiCommitCoverage),
    '平均AI参与度': person.stats.avgInvolvement !== null ? person.stats.avgInvolvement.toFixed(1) : '',
    '平均深度分数': person.stats.avgDepthScore !== null ? person.stats.avgDepthScore.toFixed(2) : '',
    '深度分布': formatDepthDistribution(person.stats.depthDistribution),
    '高阶技巧-技能': person.stats.featureCounts.skills,
    '高阶技巧-流程': person.stats.featureCounts.workflow,
    '高阶技巧-提示': person.stats.featureCounts.prompts,
    '高阶技巧-上下文': person.stats.featureCounts.context,
  }));
  addSheet(workbook, 'People', peopleRows);

  const projectRows = report.projects.map(project => ({
    '项目': project.name,
    '路径': project.path,
    '提交总数': project.stats.totalCommits,
    'AI提交数': project.stats.aiCommits,
    'AI提交占比': formatRatio(project.stats.aiCommitRatio),
    'AI提交覆盖率': formatRatio(project.stats.aiCommitCoverage),
    '平均AI参与度': project.stats.avgInvolvement !== null ? project.stats.avgInvolvement.toFixed(1) : '',
    '平均深度分数': project.stats.avgDepthScore !== null ? project.stats.avgDepthScore.toFixed(2) : '',
    '深度分布': formatDepthDistribution(project.stats.depthDistribution),
    '高阶技巧-技能': project.stats.featureCounts.skills,
    '高阶技巧-流程': project.stats.featureCounts.workflow,
    '高阶技巧-提示': project.stats.featureCounts.prompts,
    '高阶技巧-上下文': project.stats.featureCounts.context,
  }));
  addSheet(workbook, 'Projects', projectRows);

  const teamRows = report.teams.map(team => ({
    '团队': team.name,
    '仓库数': team.repos.length,
    '提交总数': team.totals.totalCommits,
    'AI提交数': team.totals.aiCommits,
    'AI提交占比': formatRatio(team.totals.aiCommitRatio),
    'AI提交覆盖率': formatRatio(team.totals.aiCommitCoverage),
    '平均AI参与度': team.totals.avgInvolvement !== null ? team.totals.avgInvolvement.toFixed(1) : '',
    '平均深度分数': team.totals.avgDepthScore !== null ? team.totals.avgDepthScore.toFixed(2) : '',
    '深度分布': formatDepthDistribution(team.totals.depthDistribution),
    '高阶技巧-技能': team.totals.featureCounts.skills,
    '高阶技巧-流程': team.totals.featureCounts.workflow,
    '高阶技巧-提示': team.totals.featureCounts.prompts,
    '高阶技巧-上下文': team.totals.featureCounts.context,
  }));
  addSheet(workbook, 'Teams', teamRows);

  return workbook;
}

module.exports = {
  buildWorkbook,
};
