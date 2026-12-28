import { describe } from 'vitest';
import { suiteMesuresLab } from '../partages/mesures-lab';
import { stockageJsonDeTest } from '../partages/stockages';

describe('stockage JSON', () => suiteMesuresLab(stockageJsonDeTest));
