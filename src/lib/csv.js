/** Download table rows as CSV. columns: [{ key, label, csv?: (row) => value }] */
export function downloadCsv(filename, columns, rows, source = 'Macurex Sensors Pvt. Ltd., EFIT ERP snapshot') {
  const esc = (v) => {
    const s = v == null ? '' : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const header = columns.map((c) => esc(c.label)).join(',')
  const body = rows
    .map((r) => columns.map((c) => esc(c.csv ? c.csv(r) : c.format ? c.format(r[c.key], r) : r[c.key])).join(','))
    .join('\n')
  const note = `# Source: ${source}. Confidential.`
  const blob = new Blob([`﻿${note}\n${header}\n${body}`], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${filename.replace(/[^a-z0-9-_]+/gi, '-').toLowerCase()}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
