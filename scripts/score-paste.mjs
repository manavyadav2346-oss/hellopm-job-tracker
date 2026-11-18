// Node 22.18+; keep real email fixtures local and out of Git.
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [fixturePath, parserPath = 'src/lib/paste-capture.ts'] = process.argv.slice(2);
const fields = ['company', 'role', 'application_date', 'job_url', 'contact_channel', 'deadline'];
const platforms = ['LinkedIn', 'Instahyre', 'Naukri', 'Indeed', 'Company / ATS'];
const normalize = (v) => typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').toLowerCase() : null;
try {
  if (!fixturePath) throw new Error();
  const cases = JSON.parse(await readFile(fixturePath, 'utf8'));
  if (!Array.isArray(cases) || !cases.length) throw new Error();
  const { captureApplicationText } = await import(pathToFileURL(resolve(parserPath)).href);
  const totals = Object.fromEntries(platforms.map(p => [p, { messages: 0, correct: 0, expected: 0, missed: 0, wrong: 0, unsupported: 0 }]));
  for (const item of cases) {
    const { platform, text, expected } = item;
    if (!platforms.includes(platform) || typeof text !== 'string' || !expected ||
        fields.some(f => !(f in expected) || (expected[f] !== null && (typeof expected[f] !== 'string' || !expected[f].trim())))) throw new Error();
    const t = totals[platform];
    t.messages++;
    let extracted = {};
    try {
      const parsed = captureApplicationText(text);
      extracted = { ...parsed.application, deadline: parsed.suggestedAction?.dueDate };
    } catch { /* A rejected input counts as missing its expected fields. */ }
    for (const field of fields) {
      // URL paths and tokens may be case sensitive.
      const norm = field === 'job_url' ? v => typeof v === 'string' ? v.trim() : null : normalize;
      const want = norm(expected[field]);
      const got = norm(extracted[field]);
      if (want !== null) {
        t.expected++;
        if (want === got) t.correct++;
        else if (got === null) t.missed++;
        else t.wrong++;
      } else if (got !== null) t.unsupported++;
    }
  }
  const total = Object.values(totals).reduce((sum, t) => Object.fromEntries(Object.keys(t).map(k => [k, (sum[k] ?? 0) + t[k]])), {});
  const withRate = t => ({ ...t, percentRight: t.expected ? +(100 * t.correct / t.expected).toFixed(1) : null });
  console.log(JSON.stringify({ overall: withRate(total), byPlatform: Object.fromEntries(Object.entries(totals).map(([p, t]) => [p, withRate(t)])) }, null, 2));
} catch {
  console.error('Usage: node scripts/score-paste.mjs <local-fixtures.json> [parser.ts]. Check the fixture format in docs/mentor-review.md.');
  process.exitCode = 1;
}
