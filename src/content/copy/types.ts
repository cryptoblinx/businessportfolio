export type Locale = 'en' | 'es';
export type GameId = 'wizard-cat-cafe' | 'domino' | 'truco' | 'caida';

export interface Department { name: string; role: string; problem: string }

export interface Copy {
  meta: { title: string; description: string };
  name: string;
  headline: string;
  subline: string;
  cta: string;
  hero: {
    departments: Department[];
    chaosMessages: { dept: string; text: string }[];
    flowMessages: { from: string; to: string; text: string }[];
    scrollHint: string;
  };
  what: { title: string; titleEm: string; paragraphs: string[] };
  office: {
    title: string;
    titleEm: string;
    intro: string;
    blueprintTitle: string;
    blueprintTitleEm: string;
    blueprint: { id: string; title: string; lines: string[] }[];
    dayTitle: string;
    dayTitleEm: string;
    day: { time: string; agent: string; did: string; neededMe: boolean }[];
    neededMe: string;
    doneAlone: string;
    figures: { key: string; label: string }[];
  };
  company: {
    title: string;
    titleEm: string;
    intro: string;
    painTitle: string;
    painTitleEm: string;
    painPoints: { dept: string; complaint: string; solvedBy: string }[];
    solved: string;
    promotedTitle: string;
    promotedTitleEm: string;
    beforeLabel: string;
    afterLabel: string;
    before: string[];
    after: string[];
    supervise: string;
  };
  models: {
    title: string;
    titleEm: string;
    intro: string;
    datasetLabel: string;
    datasetNote: string;
    trainingLabel: string;
    trainingNote: string;
    outputLabel: string;
    generating: string;
    consistency: string;
    stepWord: string;
    lossWord: string;
  };
  games: {
    title: string;
    titleEm: string;
    intro: string;
    play: string;
    items: { id: GameId; title: string; blurb: string }[];
  };
  label: {
    title: string;
    titleEm: string;
    intro: string;
    watch: string;
    links: { id: 'youtube' | 'soundcloud' | 'instagram' | 'tiktok'; label: string }[];
  };
  book: { title: string; titleEm: string; intro: string; fallback: string };
}
