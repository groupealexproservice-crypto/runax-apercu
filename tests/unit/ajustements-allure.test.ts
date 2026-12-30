import { describe } from 'vitest';
import { suiteAjustementsAllure } from '../partages/ajustements-allure';
import { stockageJsonDeTest } from '../partages/stockages';

describe('JSON', () => suiteAjustementsAllure(stockageJsonDeTest));
