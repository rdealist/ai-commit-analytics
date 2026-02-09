const PDFDocument = require('pdfkit');

function formatRatio(value) {
  if (value === null || value === undefined) return '-';
  return `${(value * 100).toFixed(2)}%`;
}

function formatDepthDistribution(dist) {
  if (!dist) return '-';
  return Object.entries(dist)
    .map(([key, val]) => `${key}:${val}`)
    .join(' ');
}

function addRow(doc, columns, widths) {
  const line = columns.map((col, idx) => {
    const width = widths[idx] || 20;
    const text = String(col ?? '');
    return text.padEnd(width, ' ');
  }).join(' ');
  doc.text(line);
}

function addTable(doc, title, rows, widths) {
  doc.moveDown(0.5);
  doc.fontSize(12).text(title);
  doc.moveDown(0.2);
  if (rows.length === 0) {
    doc.fontSize(10).text('(无数据)');
    return;
  }
  const header = Object.keys(rows[0]);
  doc.font('Helvetica-Bold');
  addRow(doc, header, widths);
  doc.font('Helvetica');
  for (const row of rows) {
    addRow(doc, header.map(key => row[key]), widths);
  }
}

function buildPdfBuffer(report) {
  return new Promise(resolve => {
    const doc = new PDFDocument({ margin: 30, size: 'A4' });
    const chunks = [];
    doc.on('data', chunk => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));

    doc.fontSize(16).text('AI Commit Analytics 报告');
    doc.moveDown(0.5);
    doc.fontSize(10).text(`生成时间: ${report.meta.generatedAt}`);
    doc.text(`时间范围: ${report.meta.since} ~ ${report.meta.until}`);
    doc.text(`仓库数量: ${report.meta.repoCount}`);
    doc.text(`提交总数: ${report.meta.commitCount}`);
    doc.text(`AI提交数: ${report.meta.aiCommitCount}`);
    doc.text(`AI提交覆盖率: ${formatRatio(report.meta.aiCommitRatio)}`);

    const peopleRows = report.people.map(person => ({
      '人员': person.name,
      '邮箱': person.email,
      '提交总数': person.stats.totalCommits,
      'AI提交数': person.stats.aiCommits,
      'AI提交占比': formatRatio(person.stats.aiCommitRatio),
      '平均深度': person.stats.avgDepthScore !== null ? person.stats.avgDepthScore.toFixed(2) : '-',
      '深度分布': formatDepthDistribution(person.stats.depthDistribution),
      '技巧(技能/流程/提示/上下文)': `${person.stats.featureCounts.skills}/${person.stats.featureCounts.workflow}/${person.stats.featureCounts.prompts}/${person.stats.featureCounts.context}`,
    }));
    addTable(doc, '人员统计', peopleRows, [12, 24, 10, 8, 10, 8, 30, 22]);

    const projectRows = report.projects.map(project => ({
      '项目': project.name,
      '提交总数': project.stats.totalCommits,
      'AI提交数': project.stats.aiCommits,
      'AI提交占比': formatRatio(project.stats.aiCommitRatio),
      '平均深度': project.stats.avgDepthScore !== null ? project.stats.avgDepthScore.toFixed(2) : '-',
      '深度分布': formatDepthDistribution(project.stats.depthDistribution),
      '技巧(技能/流程/提示/上下文)': `${project.stats.featureCounts.skills}/${project.stats.featureCounts.workflow}/${project.stats.featureCounts.prompts}/${project.stats.featureCounts.context}`,
    }));
    addTable(doc, '项目统计', projectRows, [16, 10, 8, 10, 8, 30, 22]);

    const teamRows = report.teams.map(team => ({
      '团队': team.name,
      '仓库数': team.repos.length,
      '提交总数': team.totals.totalCommits,
      'AI提交数': team.totals.aiCommits,
      'AI提交占比': formatRatio(team.totals.aiCommitRatio),
      '平均深度': team.totals.avgDepthScore !== null ? team.totals.avgDepthScore.toFixed(2) : '-',
      '深度分布': formatDepthDistribution(team.totals.depthDistribution),
      '技巧(技能/流程/提示/上下文)': `${team.totals.featureCounts.skills}/${team.totals.featureCounts.workflow}/${team.totals.featureCounts.prompts}/${team.totals.featureCounts.context}`,
    }));
    addTable(doc, '团队统计', teamRows, [14, 6, 10, 8, 10, 8, 30, 22]);

    doc.end();
  });
}

module.exports = {
  buildPdfBuffer,
};
