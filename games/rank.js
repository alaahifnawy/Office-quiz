'use strict';
// One ranking rule for both games, so the host and every player's screen show the
// same order: points first, then the lower total response time on the answers that
// scored, then whoever joined the room first, and finally the id so the result is
// always the same and never a tie nobody can explain.
function timeOf(row) {
  const ms = row && row.ms;
  return typeof ms === 'number' && ms >= 0 ? ms : Number.MAX_SAFE_INTEGER;
}

function rank(rows) {
  return (rows || []).slice().sort((a, b) =>
    (b.points || 0) - (a.points || 0) ||
    timeOf(a) - timeOf(b) ||
    (a.joinedAt || 0) - (b.joinedAt || 0) ||
    String(a.id || '').localeCompare(String(b.id || ''))
  );
}

module.exports = { rank, timeOf };
