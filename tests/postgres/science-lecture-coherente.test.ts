import { suiteScienceLectureCoherente } from '../partages/science-lecture-coherente';
import { decrireSiPostgres, stockagePostgresDeTest } from './aide';

decrireSiPostgres('Lecture scientifique cohérente sur PostgreSQL', () =>
  suiteScienceLectureCoherente(stockagePostgresDeTest),
);
