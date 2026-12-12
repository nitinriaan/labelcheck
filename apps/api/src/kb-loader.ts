import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  assertValidKnowledgeBase,
  buildKbIndex,
  type IngredientKnowledgeBase,
  type KbIndex,
} from '@truelabel/ingredients';
import { ClaimsRulesKbSchema, type ClaimRule } from '@truelabel/schemas';

export interface LoadedKnowledgeBase {
  kb: IngredientKnowledgeBase;
  kbIndex: KbIndex;
  claimRules: ClaimRule[];
}

let cachedKb: LoadedKnowledgeBase | undefined;

const THIS_DIR = dirname(fileURLToPath(import.meta.url));

export function resolveDataDir(explicitDir?: string): string {
  if (explicitDir) return explicitDir;
  const candidates = [
    resolve(process.cwd(), 'data'),
    resolve(process.cwd(), '../../data'),
    resolve(THIS_DIR, '../../../data'),
    resolve(THIS_DIR, '../../data'),
  ];
  for (const dir of candidates) {
    if (existsSync(resolve(dir, 'additives.json'))) {
      return dir;
    }
  }
  return candidates[0]!;
}

function readJsonFile(dataDir: string, filename: string): unknown {
  return JSON.parse(readFileSync(resolve(dataDir, filename), 'utf8'));
}

export function loadKnowledgeBase(dataDir?: string): LoadedKnowledgeBase {
  const resolvedDir = resolveDataDir(dataDir);
  if (cachedKb && !dataDir) {
    return cachedKb;
  }

  const kb = assertValidKnowledgeBase({
    additives: readJsonFile(resolvedDir, 'additives.json'),
    ingredients: readJsonFile(resolvedDir, 'ingredients.json'),
    sugarAliases: readJsonFile(resolvedDir, 'sugar_aliases.json'),
    fatAliases: readJsonFile(resolvedDir, 'fat_aliases.json'),
  });
  const kbIndex = buildKbIndex(kb);
  const claimRules = ClaimsRulesKbSchema.parse(readJsonFile(resolvedDir, 'claims_rules.json'));

  const loaded = { kb, kbIndex, claimRules };
  if (!dataDir) {
    cachedKb = loaded;
  }
  return loaded;
}
