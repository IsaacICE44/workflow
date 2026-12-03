#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { memoryRoot, runMemory } from './memoria-local.mjs';

const CATEGORIES = ['decisoes', 'descobertas', 'pendencias', 'resultados'];
const USAGE = 'Uso: node scripts/nota.mjs <decisoes|descobertas|pendencias|resultados> "título" "resumo" ["detalhes"]';

function subject(title) {
  const slug = title.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '');
  return slug || 'nota';
}

const [category, title, summary, details = ''] = process.argv.slice(2);
if (!CATEGORIES.includes(category) || !title?.trim() || !summary?.trim()) {
  console.error(USAGE);
  process.exit(1);
}

const response = [title, summary, details].filter(Boolean).join('\n\n');
const capture = {
  run: new Date().toISOString().slice(0, 10),
  agent: 'workflow',
  response_id: createHash('sha256').update(`${category}\n${response}`).digest('hex').slice(0, 16),
  response,
  notes: [{ categoria: category, assunto: subject(title), titulo: title, resumo: summary, detalhes: details }],
};

const root = memoryRoot(process.cwd());
const result = runMemory(root, ['registrar'], JSON.stringify(capture));
if (!result.ok) {
  console.error(result.error || 'A memória não pôde ser gravada.');
  process.exit(1);
}
console.log(`${category}/${capture.notes[0].assunto}.md gravada em ${root}`);
