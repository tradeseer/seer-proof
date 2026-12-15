import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { analyze } from './analysis.mjs'
import { plots } from './plots.mjs'

const write = process.argv[2] === '--write'
function artifact(name, content) {
  const file = new URL('../'+name, import.meta.url)
  if (write) writeFileSync(file,content)
  else assert.ok(readFileSync(file,'utf8')===content,'Diverged: '+name)
  console.log(write?'generated':'identical',name)
}

const data = analyze()
for (const key of ['masks','sensitivity','path','cells','bounds','timings']) {
  const rows = data[key]
  const cols = Object.keys(rows[0])
  const csv = [cols.join(','),...rows.map(r => cols.map(k=>r[k]).join(','))].join('\n')
  artifact('research/data/'+key+'.csv',csv+'\n')
}
for (const [key,draw] of Object.entries(plots)) {
  artifact('docs/figures/'+key+'.svg',draw(data))
}
