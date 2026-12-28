import { describe } from 'vitest';
import { suiteSci03Moteurs } from '../partages/sci03-moteurs';
import { stockageJsonDeTest } from '../partages/stockages';
describe('SCI-03 : huit moteurs lus par les services, stockage JSON', () => suiteSci03Moteurs(stockageJsonDeTest));
