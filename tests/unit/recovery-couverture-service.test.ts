import { describe } from 'vitest';
import { suiteRecoveryCouverture } from '../partages/recovery-couverture';
import { stockageJsonDeTest } from '../partages/stockages';

describe('Couverture Recovery : stockage JSON', () => suiteRecoveryCouverture(stockageJsonDeTest));
