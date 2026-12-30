import { describe } from 'vitest';
import { suiteSci04Entrees } from '../partages/sci04-entrees';
import { stockageJsonDeTest } from '../partages/stockages';

describe('SCI-04 : ce que les services donnent aux moteurs, stockage JSON', () =>
  suiteSci04Entrees(stockageJsonDeTest));
