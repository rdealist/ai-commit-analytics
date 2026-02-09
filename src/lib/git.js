const { execFileSync } = require('child_process');

function getCommits(repoPath, range) {
  const format = ['%H', '%an', '%ae', '%ad', '%s', '%b'].join('%x1f') + '%x1e';
  const args = ['log', '--no-merges', `--since=${range.since}`, `--until=${range.until}`, '--date=iso-strict', `--format=${format}`];
  let output = '';
  try {
    output = execFileSync('git', args, { cwd: repoPath, encoding: 'utf-8' });
  } catch (error) {
    return [];
  }

  return output
    .split('\x1e')
    .map(record => record.trim())
    .filter(Boolean)
    .map(record => {
      const parts = record.split('\x1f');
      return {
        hash: parts[0] || '',
        authorName: parts[1] || '',
        authorEmail: parts[2] || '',
        authorDate: parts[3] || '',
        subject: parts[4] || '',
        body: parts[5] || '',
      };
    });
}

function getRepoRoot(repoPath) {
  try {
    const output = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: repoPath, encoding: 'utf-8' });
    return output.trim();
  } catch (error) {
    return null;
  }
}

module.exports = {
  getCommits,
  getRepoRoot,
};
