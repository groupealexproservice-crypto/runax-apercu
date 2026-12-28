import { describe } from 'vitest';
import { stockageJsonDeTest } from '../partages/stockages';
import { suiteTestsTerrain } from '../partages/tests-terrain';

describe('stockage JSON', () => suiteTestsTerrain(stockageJsonDeTest));
