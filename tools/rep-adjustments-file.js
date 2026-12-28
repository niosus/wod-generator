// Reads what tools/reps.html sends and writes it to src/data/rep-adjustments.js.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const FILE = fileURLToPath(new URL('../src/data/rep-adjustments.js', import.meta.url));
const URL_PATH = '/__rep-adjustments';
export const MAX_REPS = 100;

/** The file's text with these adjustments in place of its own, sorted by movement. */
export function withAdjustments(source, adjustments) {
  const entries = Object.entries(adjustments).sort(([a], [b]) => (a < b ? -1 : 1));
  for (const [id, reps] of entries) {
    if (!/^[a-z][a-z0-9_]*$/.test(id)) throw new Error(`Not a movement: ${id}`);
    if (!Number.isInteger(reps) || reps < 1 || reps > MAX_REPS) {
      throw new Error(`Reps must be a whole number from 1 to ${MAX_REPS}: ${id}`);
    }
  }
  const body = entries.map(([id, reps]) => `\n  ${id}: ${reps}`).join(',');
  const [head] = source.split('export const');
  return `${head}export const REP_ADJUSTMENTS = {${body}${body && '\n'}};\n`;
}

/** Vite plugin for the dev server only: saves the adjustments the page sends. */
export function repAdjustments(file = FILE) {
  return {
    name: 'rep-adjustments',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(URL_PATH, async (req, res) => {
        const reply = (status, text) => {
          res.statusCode = status;
          res.end(text);
        };
        // Other sites can't send this content type without asking first.
        if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json') {
          return reply(405, 'Send the adjustments as JSON');
        }
        try {
          let body = '';
          for await (const chunk of req) body += chunk;
          const source = fs.readFileSync(file, 'utf8');
          fs.writeFileSync(file, withAdjustments(source, JSON.parse(body)));
          reply(200, 'Saved');
        } catch (error) {
          reply(400, error.message);
        }
      });
    },
    // The page already shows what it saved; a reload would only interrupt the work.
    hotUpdate: ({ file: changed }) => (changed === file ? [] : undefined)
  };
}
