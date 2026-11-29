import { unpackCrimeCase } from '../../services/ai';
import { CaseType, CrimeCase } from '../../types';
import caseAssassinato from './case_assassinato.json';
import caseFurtoArte from './case_furto_arte.json';
import caseRouboBanco from './case_roubo_banco.json';
import caseSequestro from './case_sequestro.json';

export const STATIC_CASES: Record<string, unknown>[] = [
  caseFurtoArte,
  caseAssassinato,
  caseRouboBanco,
  caseSequestro,
];

/**
 * Sorteia um caso salvo.
 */
export function getRandomStaticCase(preferredType?: CaseType): CrimeCase {

  const matching = preferredType ?
    STATIC_CASES.filter(c => c.type === preferredType) : STATIC_CASES;
  const pool = matching.length > 0 ? matching : STATIC_CASES;
  const chosen = pool[Math.floor(Math.random() * pool.length)];

  return unpackCrimeCase(chosen);
}
