import { describe } from 'vitest';
import { suiteScienceLectureCoherente } from '../partages/science-lecture-coherente';
import { stockageJsonDeTest } from '../partages/stockages';

describe('Lecture scientifique cohérente sur JSON', () => suiteScienceLectureCoherente(stockageJsonDeTest));
