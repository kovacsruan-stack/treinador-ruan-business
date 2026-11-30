import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sourcePath = resolve(projectRoot, 'docs/MFIT_EXERCISE_INVENTORY.md');
const outputPath = resolve(
  projectRoot,
  'data/mfit-source/exercise-inventory.json',
);

const expectedSessionCounts = [
  3, 2, 1, 3, 4, 5, 2, 1, 2, 3, 4, 5, 2, 1, 2, 5,
];

const markdown = await readFile(sourcePath, 'utf8');
const protocols = [];
let currentProtocol = null;
let currentSession = null;

for (const [index, rawLine] of markdown.split(/\r?\n/).entries()) {
  const line = rawLine.trim();

  const protocolMatch = line.match(
    /^## PDF (\d{2}) — ([A-Z]{3}-\d{3}) — (.+)$/,
  );

  if (protocolMatch) {
    currentProtocol = {
      sourcePdf: `${protocolMatch[1]}.pdf`,
      protocolCode: protocolMatch[2],
      sourceTitle: protocolMatch[3],
      sessions: [],
    };
    protocols.push(currentProtocol);
    currentSession = null;
    continue;
  }

  const sessionMatch = line.match(/^### Página (\d+) — (.+)$/);
  if (sessionMatch && currentProtocol) {
    currentSession = {
      sourcePage: Number(sessionMatch[1]),
      label: sessionMatch[2],
      exercises: [],
    };
    currentProtocol.sessions.push(currentSession);
    continue;
  }

  if (!line.startsWith('- ') || !currentSession) {
    continue;
  }

  const entry = line.slice(2);
  const separatorIndex = entry.indexOf(' — ');
  if (separatorIndex < 1) {
    throw new Error(
      `Linha ${index + 1}: exercício sem separador de prescrição: ${line}`,
    );
  }

  const sourceName = entry.slice(0, separatorIndex).trim();
  const prescription = entry.slice(separatorIndex + 3).trim();

  if (!sourceName || !prescription) {
    throw new Error(`Linha ${index + 1}: exercício incompleto: ${line}`);
  }

  currentSession.exercises.push({
    sourceName,
    prescription,
    classificationStatus: 'PENDING_COACH_REVIEW',
  });
}

if (protocols.length !== expectedSessionCounts.length) {
  throw new Error(
    `Esperados 16 protocolos, encontrados ${protocols.length}.`,
  );
}

for (const [index, protocol] of protocols.entries()) {
  const expected = expectedSessionCounts[index];
  if (protocol.sessions.length !== expected) {
    throw new Error(
      `${protocol.protocolCode}: esperadas ${expected} sessões, encontradas ${protocol.sessions.length}.`,
    );
  }

  for (const session of protocol.sessions) {
    if (session.exercises.length === 0) {
      throw new Error(
        `${protocol.protocolCode} / página ${session.sourcePage}: sessão sem exercícios.`,
      );
    }
  }
}

const totalSessions = protocols.reduce(
  (total, protocol) => total + protocol.sessions.length,
  0,
);
const totalExercises = protocols.reduce(
  (total, protocol) =>
    total +
    protocol.sessions.reduce(
      (sessionTotal, session) => sessionTotal + session.exercises.length,
      0,
    ),
  0,
);

const output = {
  schemaVersion: 1,
  sourceDocument: 'docs/MFIT_EXERCISE_INVENTORY.md',
  extractionStatus: 'SOURCE_REVIEWED_PENDING_COACH_APPROVAL',
  generatedAt: new Date().toISOString(),
  summary: {
    protocolCount: protocols.length,
    sessionCount: totalSessions,
    exerciseEntryCount: totalExercises,
  },
  protocols,
};

await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, `${JSON.stringify(output, null, 2)}\n`, 'utf8');

process.stdout.write(
  `Inventário gerado: ${protocols.length} protocolos, ${totalSessions} sessões, ${totalExercises} itens de exercício.\n`,
);
