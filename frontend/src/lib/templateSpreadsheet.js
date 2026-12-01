/**
 * Checklist template spreadsheets: each column heading is a checklist section (Legal, Security…),
 * and the non-empty cells under it are that section's checklist items. SheetJS loads on demand.
 */
const loadXlsx = () => import('xlsx');

export const TEMPLATE_EXTENSIONS = ['xlsx', 'xls', 'csv'];
const MAX_BYTES = 2 * 1024 * 1024;

const ext = (name = '') => (/\.([A-Za-z0-9]{1,10})$/.exec(name)?.[1] || '').toLowerCase();
const clean = (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? '').replace(/\s+/g, ' ').trim());

/** Reads the first sheet. Returns { sections: [{ name, items }], warnings: string[] }. */
export async function readTemplateFile(file) {
  if (!TEMPLATE_EXTENSIONS.includes(ext(file.name))) throw new Error('Choose an .xlsx, .xls or .csv file.');
  if (!file.size) throw new Error('The file is empty.');
  if (file.size > MAX_BYTES) throw new Error('The file is larger than 2 MB.');
  const XLSX = await loadXlsx();
  let wb;
  try {
    wb = XLSX.read(await file.arrayBuffer(), { type: 'array', raw: ext(file.name) === 'csv', dense: true });
  } catch {
    throw new Error('This file couldn’t be read. Save it as .xlsx and try again.');
  }
  const sheet = wb.Sheets[wb.SheetNames[0]];
  if (!sheet) throw new Error('The file has no sheets.');
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '', blankrows: false });
  const headerIndex = rows.findIndex((r) => r.some((c) => clean(c)));
  if (headerIndex === -1) throw new Error('The first sheet is empty.');
  const header = rows[headerIndex];
  const warnings = [];
  const sections = [];
  const seen = new Set();
  header.forEach((h, col) => {
    const name = clean(h).slice(0, 80);
    const items = rows
      .slice(headerIndex + 1)
      .map((r) => clean(r[col]))
      .filter(Boolean);
    if (!name) {
      if (items.length) warnings.push(`Column ${col + 1} has items but no heading — it was skipped.`);
      return;
    }
    if (seen.has(name.toLowerCase())) {
      warnings.push(`“${name}” appears twice — the second column was skipped.`);
      return;
    }
    seen.add(name.toLowerCase());
    const long = items.filter((i) => i.length > 200).length;
    if (long) warnings.push(`${long} item(s) in “${name}” were cut to 200 characters.`);
    sections.push({ name, items: items.map((i) => i.slice(0, 200)).slice(0, 200) });
  });
  if (!sections.length) throw new Error('No sections found. Put section names (Legal, Security…) in the first row.');
  if (!sections.some((s) => s.items.length)) throw new Error('No checklist items found under the headings.');
  if (sections.length > 30) throw new Error('Up to 30 sections (columns) per template.');
  return { sections, warnings };
}

async function writeSections(sections, fileName) {
  const XLSX = await loadXlsx();
  const depth = Math.max(...sections.map((s) => s.items.length), 0);
  const aoa = [sections.map((s) => s.name)];
  for (let i = 0; i < depth; i += 1) aoa.push(sections.map((s) => s.items[i] ?? ''));
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = sections.map((s) => ({ wch: Math.min(60, Math.max(18, s.name.length + 2, ...s.items.map((i) => i.length + 2))) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Checklist');
  XLSX.writeFile(wb, fileName, { compression: true });
}

/** The format to fill in: one column per section, one checklist item per row. */
export function downloadTemplateFormat() {
  return writeSections(
    [
      { name: 'Legal', items: ['NDA signed', 'Contract / SOW signed', 'Privacy policy page', 'Terms & conditions page', 'Cookie consent'] },
      { name: 'Security', items: ['SSL certificate installed', 'Admin passwords rotated', 'Dependencies updated', 'Backups configured', 'Penetration test'] },
      { name: 'Design', items: ['Brand assets received', 'Wireframes approved', 'UI designs approved'] },
      { name: 'Development', items: ['Repository set up', 'Staging environment', 'API integration', 'Code review'] },
      { name: 'Launch', items: ['Domain & DNS', 'Analytics installed', 'Client sign-off', 'Handover documents'] },
    ],
    'overload-checklist-template-format.xlsx'
  );
}

export function downloadTemplate(template) {
  const name = template.name.replace(/[^\w-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'template';
  return writeSections(template.sections?.length ? template.sections : [{ name: 'Checklist', items: template.items || [] }], `${name}.xlsx`);
}
