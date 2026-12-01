// Generates docs/REFERENCES.md from src/data/references.ts (single source of truth).
import { build } from 'esbuild';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const out = join(mkdtempSync(join(tmpdir(), 'refs-')), 'refs.mjs');
await build({ entryPoints: ['src/data/references.ts'], bundle: true, format: 'esm', outfile: out, logLevel: 'silent' });
const { REFERENCES, EVIDENCE_CLASS_LABEL } = await import(pathToFileURL(out).href);
const lines = [
  '# Referências científicas',
  '',
  'Gerado automaticamente a partir de `src/data/references.ts` (`node scripts/gen-references.mjs`).',
  '',
  'Verificação: entradas com PMID tiveram título, primeiro autor, periódico, ano e DOI conferidos na NCBI E-utilities (esummary) em 2026-12-01. Páginas institucionais (NIH ODS, AIS, ANVISA, TACO, TBCA, USDA, Android) foram fornecidas pela especificação e **não** foram reverificadas nesta versão. As interpretações práticas são resumos do app.',
  '',
  '| # | Referência | Tipo | Verificação | Uso no app |',
  '|---|---|---|---|---|',
  ...REFERENCES.map((r, i) => `| ${i + 1} | ${r.authors} (${r.year}). *${r.title}*. ${r.journal}.${r.doi ? ` DOI [${r.doi}](https://doi.org/${r.doi}).` : ''}${r.pmid ? ` PMID [${r.pmid}](${r.url}).` : ` [link](${r.url})`} | ${EVIDENCE_CLASS_LABEL[r.evidence]} | ${r.verification === 'pubmed_esummary' ? 'PubMed ✓' : 'link não reverificado'} | ${r.practical.replace(/\|/g, '/')} |`),
  '',
];
writeFileSync('docs/REFERENCES.md', lines.join('\n'));
console.log(`docs/REFERENCES.md: ${REFERENCES.length} references`);
