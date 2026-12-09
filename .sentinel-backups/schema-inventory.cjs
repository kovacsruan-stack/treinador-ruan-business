const fs = require('node:fs');
const path = require('node:path');
const { getDMMF } = require('@prisma/internals');
(async () => {
  const schema = fs.readFileSync('prisma/schema.prisma', 'utf8');
  const dmmf = await getDMMF({ datamodel: schema });
  const models = dmmf.datamodel.models.map(m => ({
    model: m.name,
    table: m.dbName || m.name,
    columns: m.fields.filter(f => f.kind !== 'object').length
  }));
  const migrations = fs.readdirSync('prisma/migrations', {withFileTypes:true})
    .filter(x => x.isDirectory()).map(x => x.name).sort();
  process.stdout.write(JSON.stringify({models, migrations}, null, 2));
})().catch(e => { console.error(e.message); process.exit(1); });
