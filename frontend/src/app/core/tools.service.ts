import { Injectable, signal } from '@angular/core';

/** Outils accessibles depuis le menu « Outils » et l'accueil (innovations 2, 3, 4 et 6). */
export const TOOLS = [
  { key: 'simulator', icon: 'compass', link: '/simulateur' },
  { key: 'passport', icon: 'doc', link: '/fiche-rendez-vous' },
  { key: 'stages', icon: 'clock', link: '/etapes' },
  { key: 'myths', icon: 'chat', link: '/vrai-ou-faux' },
];

/** Fiche de préparation au rendez-vous (innovation 3). */
export interface Passport {
  situations: string;
  solutions: string;
  questions: string;
  /** Clé de l'interlocuteur choisi ('' : autre). */
  contact: string;
}

export const EMPTY_PASSPORT: Passport = {
  situations: '',
  solutions: '',
  questions: '',
  contact: '',
};

/**
 * État des outils (simulateur d'aménagements, fiche de rendez-vous). Comme les réponses au
 * questionnaire, il vit uniquement en mémoire, dans cet onglet : rien n'est enregistré ni envoyé.
 */
@Injectable({ providedIn: 'root' })
export class ToolsService {
  /** Situations cochées dans le simulateur (null : pas encore utilisé). */
  readonly situations = signal<string[] | null>(null);
  /** Fiche en cours de rédaction (null : pas encore ouverte). */
  readonly passport = signal<Passport | null>(null);

  clear(): void {
    this.situations.set(null);
    this.passport.set(null);
  }
}
