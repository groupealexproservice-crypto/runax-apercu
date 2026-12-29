import { vi } from 'vitest';
import { suiteCommentairesSuspendus } from '../partages/commentaires-suspendus';
import { stockageJsonDeTest } from '../partages/stockages';

vi.mock('server-only', () => ({}));

suiteCommentairesSuspendus(stockageJsonDeTest);
