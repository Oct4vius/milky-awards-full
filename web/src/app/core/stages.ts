import { EditionStage } from '../data/models';

export type ActiveStage = Exclude<EditionStage, 'finished'>;

export interface Stage {
  id: ActiveStage;
  title: string;
  /** What people do in it, in one line. */
  summary: string;
  /** Column with its deadline. The gala has none: it ends when it ends. */
  deadline?: 'categories_close_at' | 'nominations_close_at' | 'voting_close_at';
  /** Whether people go through it category by category, so that there is progress to show. */
  hasSteps?: true;
  /** Its page, once it exists. */
  action?: { path: string; open: string; closed: string };
}

/** The stages, in order. A new page is added here; no screen needs to change. */
export const STAGES: readonly Stage[] = [
  {
    id: 'categories',
    title: 'Categorías',
    summary: 'Di qué se premia este año y apoya las que te gusten.',
    deadline: 'categories_close_at',
    action: { path: '/categorias', open: 'Escoger categorías', closed: 'Ver categorías' },
  },
  {
    id: 'nominations',
    title: 'Nominados',
    summary: 'Pon a competir a tu gente y a los mejores clips.',
    deadline: 'nominations_close_at',
    hasSteps: true,
    action: { path: '/nominar', open: 'Nominar', closed: 'Ver mis nominados' },
  },
  {
    id: 'voting',
    title: 'Votación',
    summary: 'Un voto por categoría. Piénsalo bien.',
    deadline: 'voting_close_at',
    hasSteps: true,
    action: { path: '/votar', open: 'Votar', closed: 'Ver mis votos' },
  },
  { id: 'gala', title: 'Gala', summary: 'Nos vemos en Discord. Trae tu vaso de leche.' },
];
