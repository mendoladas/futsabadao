export type GameModality = 'futsal' | 'fut7' | 'campo';

export interface TacticalSlotDef {
  id: string;
  role: 'GOL' | 'DEF' | 'MEI' | 'ATA';
  label: string;
  x: number; // 0 - 100% width
  y: number; // 0 - 100% height (top = attack, bottom = defense/goal)
}

export interface MatchFormationDef {
  id: string;
  name: string;
  modality: GameModality;
  startersCount: number;
  shortDesc: string;
  counts: {
    DEF: number;
    MEI: number;
    ATA: number;
  };
  slots: TacticalSlotDef[];
}

export const MODALITY_INFO: Record<GameModality, {
  name: string;
  badge: string;
  icon: string;
  startersPerTeam: number;
  description: string;
  pitchType: 'indoor' | 'society' | 'field';
}> = {
  futsal: {
    name: 'Futsal',
    badge: '5 vs 5',
    icon: '⚡',
    startersPerTeam: 5,
    description: 'Quadra de futsal • 1 Goleiro + 4 Linha',
    pitchType: 'indoor'
  },
  fut7: {
    name: 'Fut7 / Society',
    badge: '7 vs 7',
    icon: '🏆',
    startersPerTeam: 7,
    description: 'Campo society tradicional • 1 Goleiro + 6 Linha',
    pitchType: 'society'
  },
  campo: {
    name: 'Futebol (Campo)',
    badge: '11 vs 11',
    icon: '🌿',
    startersPerTeam: 11,
    description: 'Campo oficial • 1 Goleiro + 10 Linha',
    pitchType: 'field'
  }
};

export const MATCH_FORMATIONS: Record<string, MatchFormationDef> = {
  // ==========================================
  // FUTSAL (5 vs 5 - 1 GOL + 4 LINHA)
  // ==========================================
  'futsal-1-2-1': {
    id: 'futsal-1-2-1',
    name: '1-2-1 (Losango Clássico)',
    modality: 'futsal',
    startersCount: 5,
    shortDesc: 'Padrão mundial: 1 Fixo, 2 Alas abertos e 1 Pivô de referência.',
    counts: { DEF: 1, MEI: 2, ATA: 1 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'GOL', x: 50, y: 88 },
      { id: 'fix', role: 'DEF', label: 'FIX', x: 50, y: 66 },
      { id: 'ala_e', role: 'MEI', label: 'ALA E', x: 20, y: 44 },
      { id: 'ala_d', role: 'MEI', label: 'ALA D', x: 80, y: 44 },
      { id: 'piv', role: 'ATA', label: 'PIV', x: 50, y: 18 }
    ]
  },
  'futsal-2-2': {
    id: 'futsal-2-2',
    name: '2-2 (Quadrado / Bloco)',
    modality: 'futsal',
    startersCount: 5,
    shortDesc: 'Equilíbrio e solidez: 2 defensores na base e 2 atacantes na frente.',
    counts: { DEF: 2, MEI: 0, ATA: 2 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'GOL', x: 50, y: 88 },
      { id: 'def_e', role: 'DEF', label: 'FIX E', x: 30, y: 64 },
      { id: 'def_d', role: 'DEF', label: 'FIX D', x: 70, y: 64 },
      { id: 'ata_e', role: 'ATA', label: 'PIV E', x: 30, y: 26 },
      { id: 'ata_d', role: 'ATA', label: 'PIV D', x: 70, y: 26 }
    ]
  },
  'futsal-3-1': {
    id: 'futsal-3-1',
    name: '3-1 (Muralha / Contra-ataque)',
    modality: 'futsal',
    startersCount: 5,
    shortDesc: 'Linha de 3 defensiva e pivô isolado para transição rápida.',
    counts: { DEF: 3, MEI: 0, ATA: 1 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'GOL', x: 50, y: 88 },
      { id: 'def_e', role: 'DEF', label: 'DEF E', x: 22, y: 62 },
      { id: 'fix_c', role: 'DEF', label: 'FIX', x: 50, y: 68 },
      { id: 'def_d', role: 'DEF', label: 'DEF D', x: 78, y: 62 },
      { id: 'piv', role: 'ATA', label: 'PIV', x: 50, y: 20 }
    ]
  },
  'futsal-1-1-2': {
    id: 'futsal-1-1-2',
    name: '1-1-2 (Ofensivo / Pressão)',
    modality: 'futsal',
    startersCount: 5,
    shortDesc: 'Marcação alta com 2 atacantes sufocando a saída adversária.',
    counts: { DEF: 1, MEI: 1, ATA: 2 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'GOL', x: 50, y: 88 },
      { id: 'fix', role: 'DEF', label: 'FIX', x: 50, y: 68 },
      { id: 'mei', role: 'MEI', label: 'MEI', x: 50, y: 44 },
      { id: 'piv_1', role: 'ATA', label: 'PIV 1', x: 32, y: 20 },
      { id: 'piv_2', role: 'ATA', label: 'PIV 2', x: 68, y: 20 }
    ]
  },
  'futsal-4-0': {
    id: 'futsal-4-0',
    name: '4-0 (Linha / Falso 9)',
    modality: 'futsal',
    startersCount: 5,
    shortDesc: 'Sem pivô fixo: 4 jogadores móveis em rodízio constante.',
    counts: { DEF: 0, MEI: 4, ATA: 0 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'GOL', x: 50, y: 88 },
      { id: 'ala_e', role: 'MEI', label: 'ALA E', x: 18, y: 48 },
      { id: 'mei_1', role: 'MEI', label: 'MEI 1', x: 38, y: 52 },
      { id: 'mei_2', role: 'MEI', label: 'MEI 2', x: 62, y: 52 },
      { id: 'ala_d', role: 'MEI', label: 'ALA D', x: 82, y: 48 }
    ]
  },
  'futsal-2-1-1': {
    id: 'futsal-2-1-1',
    name: '2-1-1 (Triângulo Defensivo)',
    modality: 'futsal',
    startersCount: 5,
    shortDesc: 'Dois fixos de contenção, um armador e um pivô rápido.',
    counts: { DEF: 2, MEI: 1, ATA: 1 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'GOL', x: 50, y: 88 },
      { id: 'fix_e', role: 'DEF', label: 'FIX E', x: 30, y: 68 },
      { id: 'fix_d', role: 'DEF', label: 'FIX D', x: 70, y: 68 },
      { id: 'mei', role: 'MEI', label: 'MEI', x: 50, y: 44 },
      { id: 'piv', role: 'ATA', label: 'PIV', x: 50, y: 20 }
    ]
  },
  'futsal-1-3-0': {
    id: 'futsal-1-3-0',
    name: '1-3-0 (Linha Móvel de Passes)',
    modality: 'futsal',
    startersCount: 5,
    shortDesc: 'Controle de posse: 1 fixo e 3 meias trocando de posição.',
    counts: { DEF: 1, MEI: 3, ATA: 0 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'GOL', x: 50, y: 88 },
      { id: 'fix', role: 'DEF', label: 'FIX', x: 50, y: 70 },
      { id: 'ala_e', role: 'MEI', label: 'ALA E', x: 20, y: 44 },
      { id: 'mei', role: 'MEI', label: 'MEI C', x: 50, y: 40 },
      { id: 'ala_d', role: 'MEI', label: 'ALA D', x: 80, y: 44 }
    ]
  },
  'futsal-goleiro-linha': {
    id: 'futsal-goleiro-linha',
    name: '5-0 (Goleiro-Linha / Pressão Total)',
    modality: 'futsal',
    startersCount: 5,
    shortDesc: 'Todos no ataque: goleiro atua na quadra adversária com superioridade numérica.',
    counts: { DEF: 0, MEI: 3, ATA: 2 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'GK/LINHA', x: 50, y: 62 },
      { id: 'ala_e', role: 'MEI', label: 'ALA E', x: 16, y: 40 },
      { id: 'ala_d', role: 'MEI', label: 'ALA D', x: 84, y: 40 },
      { id: 'piv_1', role: 'ATA', label: 'PIV 1', x: 32, y: 18 },
      { id: 'piv_2', role: 'ATA', label: 'PIV 2', x: 68, y: 18 }
    ]
  },

  // ==========================================
  // FUT7 / SOCIETY (7 vs 7 - 1 GOL + 6 LINHA)
  // ==========================================
  'fut7-1-2-3-1': {
    id: 'fut7-1-2-3-1',
    name: '1-2-3-1 (Equilíbrio Tático)',
    modality: 'fut7',
    startersCount: 7,
    shortDesc: 'A formação padrão do Fut7: 2 zagueiros, 3 meias dinâmicos e 1 centroavante.',
    counts: { DEF: 2, MEI: 3, ATA: 1 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'GOL', x: 50, y: 88 },
      { id: 'zag_e', role: 'DEF', label: 'ZAG E', x: 32, y: 70 },
      { id: 'zag_d', role: 'DEF', label: 'ZAG D', x: 68, y: 70 },
      { id: 'mei_e', role: 'MEI', label: 'MEI E', x: 20, y: 45 },
      { id: 'mei_c', role: 'MEI', label: 'MEI C', x: 50, y: 45 },
      { id: 'mei_d', role: 'MEI', label: 'MEI D', x: 80, y: 45 },
      { id: 'ata', role: 'ATA', label: 'ATA', x: 50, y: 18 }
    ]
  },
  'fut7-1-3-2-1': {
    id: 'fut7-1-3-2-1',
    name: '1-3-2-1 (Linha de 3 com Laterais)',
    modality: 'fut7',
    startersCount: 7,
    shortDesc: 'Laterais que apoiam pelas pontas com cobertura do zagueiro central.',
    counts: { DEF: 3, MEI: 2, ATA: 1 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'GOL', x: 50, y: 88 },
      { id: 'lat_e', role: 'DEF', label: 'LAT E', x: 18, y: 66 },
      { id: 'zag_c', role: 'DEF', label: 'ZAG', x: 50, y: 72 },
      { id: 'lat_d', role: 'DEF', label: 'LAT D', x: 82, y: 66 },
      { id: 'mei_1', role: 'MEI', label: 'VOL', x: 35, y: 44 },
      { id: 'mei_2', role: 'MEI', label: 'MEI', x: 65, y: 44 },
      { id: 'ata', role: 'ATA', label: 'ATA', x: 50, y: 18 }
    ]
  },
  'fut7-1-2-2-2': {
    id: 'fut7-1-2-2-2',
    name: '1-2-2-2 (Ofensiva Dupla)',
    modality: 'fut7',
    startersCount: 7,
    shortDesc: '2 atacantes agressivos na área abastecidos por 2 meias articuladores.',
    counts: { DEF: 2, MEI: 2, ATA: 2 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'GOL', x: 50, y: 88 },
      { id: 'def_e', role: 'DEF', label: 'ZAG E', x: 32, y: 70 },
      { id: 'def_d', role: 'DEF', label: 'ZAG D', x: 68, y: 70 },
      { id: 'mei_e', role: 'MEI', label: 'MEI E', x: 30, y: 45 },
      { id: 'mei_d', role: 'MEI', label: 'MEI D', x: 70, y: 45 },
      { id: 'ata_1', role: 'ATA', label: 'ATA 1', x: 34, y: 20 },
      { id: 'ata_2', role: 'ATA', label: 'ATA 2', x: 66, y: 20 }
    ]
  },
  'fut7-1-3-1-2': {
    id: 'fut7-1-3-1-2',
    name: '1-3-1-2 (Pressão Alta)',
    modality: 'fut7',
    startersCount: 7,
    shortDesc: '3 defensores sólidos, 1 maestro no meio e 2 atacantes pressionando.',
    counts: { DEF: 3, MEI: 1, ATA: 2 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'GOL', x: 50, y: 88 },
      { id: 'def_e', role: 'DEF', label: 'DEF E', x: 20, y: 68 },
      { id: 'def_c', role: 'DEF', label: 'ZAG', x: 50, y: 72 },
      { id: 'def_d', role: 'DEF', label: 'DEF D', x: 80, y: 68 },
      { id: 'mei', role: 'MEI', label: 'MEI', x: 50, y: 44 },
      { id: 'ata_1', role: 'ATA', label: 'ATA 1', x: 32, y: 20 },
      { id: 'ata_2', role: 'ATA', label: 'ATA 2', x: 68, y: 20 }
    ]
  },
  'fut7-1-1-4-1': {
    id: 'fut7-1-1-4-1',
    name: '1-1-4-1 (Domínio do Meio)',
    modality: 'fut7',
    startersCount: 7,
    shortDesc: 'Povoamento maciço da intermediária para reter a posse da bola.',
    counts: { DEF: 1, MEI: 4, ATA: 1 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'GOL', x: 50, y: 88 },
      { id: 'fix', role: 'DEF', label: 'FIX', x: 50, y: 72 },
      { id: 'ala_e', role: 'MEI', label: 'ALA E', x: 16, y: 46 },
      { id: 'mei_1', role: 'MEI', label: 'MEI 1', x: 38, y: 48 },
      { id: 'mei_2', role: 'MEI', label: 'MEI 2', x: 62, y: 48 },
      { id: 'ala_d', role: 'MEI', label: 'ALA D', x: 84, y: 46 },
      { id: 'ata', role: 'ATA', label: 'ATA', x: 50, y: 18 }
    ]
  },
  'fut7-1-4-1-1': {
    id: 'fut7-1-4-1-1',
    name: '1-4-1-1 (Retranca de Aço)',
    modality: 'fut7',
    startersCount: 7,
    shortDesc: 'Linha defensiva de 4 jogadores para anular qualquer investida adversária.',
    counts: { DEF: 4, MEI: 1, ATA: 1 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'GOL', x: 50, y: 88 },
      { id: 'le', role: 'DEF', label: 'LE', x: 16, y: 68 },
      { id: 'zag_1', role: 'DEF', label: 'ZAG 1', x: 38, y: 72 },
      { id: 'zag_2', role: 'DEF', label: 'ZAG 2', x: 62, y: 72 },
      { id: 'ld', role: 'DEF', label: 'LD', x: 84, y: 68 },
      { id: 'mei', role: 'MEI', label: 'MEI', x: 50, y: 44 },
      { id: 'ata', role: 'ATA', label: 'ATA', x: 50, y: 18 }
    ]
  },

  // ==========================================
  // FUTEBOL DE CAMPO (11 vs 11 - 1 GOL + 10 LINHA)
  // ==========================================
  'campo-4-3-3': {
    id: 'campo-4-3-3',
    name: '4-3-3 (Ofensivo com Pontas)',
    modality: 'campo',
    startersCount: 11,
    shortDesc: 'Clássico moderno: 4 defensores, trinca de meio e pontas velozes abrindo o campo.',
    counts: { DEF: 4, MEI: 3, ATA: 3 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'GOL', x: 50, y: 90 },
      { id: 'le', role: 'DEF', label: 'LE', x: 14, y: 72 },
      { id: 'zag_e', role: 'DEF', label: 'ZAG E', x: 38, y: 76 },
      { id: 'zag_d', role: 'DEF', label: 'ZAG D', x: 62, y: 76 },
      { id: 'ld', role: 'DEF', label: 'LD', x: 86, y: 72 },
      { id: 'vol', role: 'MEI', label: 'VOL', x: 50, y: 56 },
      { id: 'mei_e', role: 'MEI', label: 'MC E', x: 30, y: 44 },
      { id: 'mei_d', role: 'MEI', label: 'MC D', x: 70, y: 44 },
      { id: 'pte', role: 'ATA', label: 'PTE', x: 18, y: 20 },
      { id: 'ca', role: 'ATA', label: 'CA', x: 50, y: 16 },
      { id: 'ptd', role: 'ATA', label: 'PTD', x: 82, y: 20 }
    ]
  },
  'campo-4-4-2': {
    id: 'campo-4-4-2',
    name: '4-4-2 (Tradicional Britânico)',
    modality: 'campo',
    startersCount: 11,
    shortDesc: 'Equilíbrio máximo entre linhas com dupla de ataque e meias laterais.',
    counts: { DEF: 4, MEI: 4, ATA: 2 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'GOL', x: 50, y: 90 },
      { id: 'le', role: 'DEF', label: 'LE', x: 14, y: 72 },
      { id: 'zag_e', role: 'DEF', label: 'ZAG E', x: 38, y: 76 },
      { id: 'zag_d', role: 'DEF', label: 'ZAG D', x: 62, y: 76 },
      { id: 'ld', role: 'DEF', label: 'LD', x: 86, y: 72 },
      { id: 'me', role: 'MEI', label: 'ME', x: 16, y: 48 },
      { id: 'vol_1', role: 'MEI', label: 'VOL', x: 38, y: 52 },
      { id: 'vol_2', role: 'MEI', label: 'MC', x: 62, y: 52 },
      { id: 'md', role: 'MEI', label: 'MD', x: 84, y: 48 },
      { id: 'ata_1', role: 'ATA', label: 'ATA 1', x: 36, y: 18 },
      { id: 'ata_2', role: 'ATA', label: 'ATA 2', x: 64, y: 18 }
    ]
  },
  'campo-4-2-3-1': {
    id: 'campo-4-2-3-1',
    name: '4-2-3-1 (Moderno / Duplo Volante)',
    modality: 'campo',
    startersCount: 11,
    shortDesc: '2 volantes protegendo a zaga e linha de 3 meias municiando o centroavante.',
    counts: { DEF: 4, MEI: 5, ATA: 1 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'GOL', x: 50, y: 90 },
      { id: 'le', role: 'DEF', label: 'LE', x: 14, y: 72 },
      { id: 'zag_e', role: 'DEF', label: 'ZAG E', x: 38, y: 76 },
      { id: 'zag_d', role: 'DEF', label: 'ZAG D', x: 62, y: 76 },
      { id: 'ld', role: 'DEF', label: 'LD', x: 86, y: 72 },
      { id: 'vol_1', role: 'MEI', label: 'VOL 1', x: 36, y: 58 },
      { id: 'vol_2', role: 'MEI', label: 'VOL 2', x: 64, y: 58 },
      { id: 'mei_e', role: 'MEI', label: 'MOE', x: 20, y: 38 },
      { id: 'mei_c', role: 'MEI', label: 'MOC', x: 50, y: 34 },
      { id: 'mei_d', role: 'MEI', label: 'MOD', x: 80, y: 38 },
      { id: 'ca', role: 'ATA', label: 'CA', x: 50, y: 16 }
    ]
  },
  'campo-3-5-2': {
    id: 'campo-3-5-2',
    name: '3-5-2 (Alas Livres)',
    modality: 'campo',
    startersCount: 11,
    shortDesc: 'Três zagueiros fortes com alas correndo o corredor inteiro e 2 atacantes.',
    counts: { DEF: 3, MEI: 5, ATA: 2 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'GOL', x: 50, y: 90 },
      { id: 'zag_e', role: 'DEF', label: 'ZAG E', x: 25, y: 75 },
      { id: 'zag_c', role: 'DEF', label: 'LÍBERO', x: 50, y: 78 },
      { id: 'zag_d', role: 'DEF', label: 'ZAG D', x: 75, y: 75 },
      { id: 'ala_e', role: 'MEI', label: 'ALA E', x: 12, y: 48 },
      { id: 'vol_1', role: 'MEI', label: 'VOL', x: 38, y: 56 },
      { id: 'vol_2', role: 'MEI', label: 'MC', x: 62, y: 56 },
      { id: 'mei', role: 'MEI', label: 'MEI', x: 50, y: 38 },
      { id: 'ala_d', role: 'MEI', label: 'ALA D', x: 88, y: 48 },
      { id: 'ata_1', role: 'ATA', label: 'ATA 1', x: 36, y: 18 },
      { id: 'ata_2', role: 'ATA', label: 'ATA 2', x: 64, y: 18 }
    ]
  },
  'campo-5-3-2': {
    id: 'campo-5-3-2',
    name: '5-3-2 (Defesa Impenetrável)',
    modality: 'campo',
    startersCount: 11,
    shortDesc: 'Cinco defensores fechando todas as linhas de passe com contragolpe rápido.',
    counts: { DEF: 5, MEI: 3, ATA: 2 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'GOL', x: 50, y: 90 },
      { id: 'ala_e', role: 'DEF', label: 'LE', x: 12, y: 68 },
      { id: 'zag_1', role: 'DEF', label: 'ZAG 1', x: 32, y: 76 },
      { id: 'zag_2', role: 'DEF', label: 'ZAG C', x: 50, y: 78 },
      { id: 'zag_3', role: 'DEF', label: 'ZAG 2', x: 68, y: 76 },
      { id: 'ala_d', role: 'DEF', label: 'LD', x: 88, y: 68 },
      { id: 'mei_1', role: 'MEI', label: 'MC 1', x: 30, y: 46 },
      { id: 'mei_c', role: 'MEI', label: 'VOL', x: 50, y: 50 },
      { id: 'mei_2', role: 'MEI', label: 'MC 2', x: 70, y: 46 },
      { id: 'ata_1', role: 'ATA', label: 'ATA 1', x: 36, y: 18 },
      { id: 'ata_2', role: 'ATA', label: 'ATA 2', x: 64, y: 18 }
    ]
  },
  'campo-4-1-4-1': {
    id: 'campo-4-1-4-1',
    name: '4-1-4-1 (Pressão e Posse)',
    modality: 'campo',
    startersCount: 11,
    shortDesc: 'Um primeiro volante à frente da zaga e quatro meias em linha pressionando.',
    counts: { DEF: 4, MEI: 5, ATA: 1 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'GOL', x: 50, y: 90 },
      { id: 'le', role: 'DEF', label: 'LE', x: 14, y: 72 },
      { id: 'zag_e', role: 'DEF', label: 'ZAG E', x: 38, y: 76 },
      { id: 'zag_d', role: 'DEF', label: 'ZAG D', x: 62, y: 76 },
      { id: 'ld', role: 'DEF', label: 'LD', x: 86, y: 72 },
      { id: 'vol', role: 'MEI', label: 'VOL', x: 50, y: 58 },
      { id: 'me', role: 'MEI', label: 'ME', x: 16, y: 40 },
      { id: 'mei_1', role: 'MEI', label: 'MC 1', x: 38, y: 38 },
      { id: 'mei_2', role: 'MEI', label: 'MC 2', x: 62, y: 38 },
      { id: 'md', role: 'MEI', label: 'MD', x: 84, y: 40 },
      { id: 'ca', role: 'ATA', label: 'CA', x: 50, y: 16 }
    ]
  },
  'campo-5-4-1': {
    id: 'campo-5-4-1',
    name: '5-4-1 (Muralha Retrancada & Contra-ataque)',
    modality: 'campo',
    startersCount: 11,
    shortDesc: 'Linha de 5 defensores protegida por 4 meias e centroavante veloz de contragolpe.',
    counts: { DEF: 5, MEI: 4, ATA: 1 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'GOL', x: 50, y: 90 },
      { id: 'le', role: 'DEF', label: 'LE', x: 12, y: 70 },
      { id: 'zag_1', role: 'DEF', label: 'ZAG 1', x: 30, y: 76 },
      { id: 'zag_c', role: 'DEF', label: 'ZAG C', x: 50, y: 78 },
      { id: 'zag_2', role: 'DEF', label: 'ZAG 2', x: 70, y: 76 },
      { id: 'ld', role: 'DEF', label: 'LD', x: 88, y: 70 },
      { id: 'me', role: 'MEI', label: 'ME', x: 16, y: 46 },
      { id: 'mc_1', role: 'MEI', label: 'MC 1', x: 38, y: 50 },
      { id: 'mc_2', role: 'MEI', label: 'MC 2', x: 62, y: 50 },
      { id: 'md', role: 'MEI', label: 'MD', x: 84, y: 46 },
      { id: 'ca', role: 'ATA', label: 'CA', x: 50, y: 16 }
    ]
  },
  'campo-3-4-3': {
    id: 'campo-3-4-3',
    name: '3-4-3 (Ultra-Ofensivo / Tridente)',
    modality: 'campo',
    startersCount: 11,
    shortDesc: 'Ataque avassalador com 3 zagueiros, 4 no meio e tridente de pontas abertos.',
    counts: { DEF: 3, MEI: 4, ATA: 3 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'GOL', x: 50, y: 90 },
      { id: 'zag_e', role: 'DEF', label: 'ZAG E', x: 26, y: 76 },
      { id: 'zag_c', role: 'DEF', label: 'ZAG C', x: 50, y: 78 },
      { id: 'zag_d', role: 'DEF', label: 'ZAG D', x: 74, y: 76 },
      { id: 'ala_e', role: 'MEI', label: 'ALA E', x: 14, y: 48 },
      { id: 'mc_1', role: 'MEI', label: 'MC 1', x: 38, y: 52 },
      { id: 'mc_2', role: 'MEI', label: 'MC 2', x: 62, y: 52 },
      { id: 'ala_d', role: 'MEI', label: 'ALA D', x: 86, y: 48 },
      { id: 'pte', role: 'ATA', label: 'PTE', x: 20, y: 20 },
      { id: 'ca', role: 'ATA', label: 'CA', x: 50, y: 16 },
      { id: 'ptd', role: 'ATA', label: 'PTD', x: 80, y: 20 }
    ]
  },
  'campo-4-2-4': {
    id: 'campo-4-2-4',
    name: '4-2-4 (Pressão Total / Brasil 1958)',
    modality: 'campo',
    startersCount: 11,
    shortDesc: 'Quatro defensores, dois volantes centrais e quatro atacantes agressivos na área.',
    counts: { DEF: 4, MEI: 2, ATA: 4 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'GOL', x: 50, y: 90 },
      { id: 'le', role: 'DEF', label: 'LE', x: 14, y: 72 },
      { id: 'zag_e', role: 'DEF', label: 'ZAG E', x: 38, y: 76 },
      { id: 'zag_d', role: 'DEF', label: 'ZAG D', x: 62, y: 76 },
      { id: 'ld', role: 'DEF', label: 'LD', x: 86, y: 72 },
      { id: 'vol_1', role: 'MEI', label: 'VOL 1', x: 38, y: 52 },
      { id: 'vol_2', role: 'MEI', label: 'VOL 2', x: 62, y: 52 },
      { id: 'pte', role: 'ATA', label: 'PTE', x: 16, y: 22 },
      { id: 'ata_1', role: 'ATA', label: 'ATA 1', x: 38, y: 16 },
      { id: 'ata_2', role: 'ATA', label: 'ATA 2', x: 62, y: 16 },
      { id: 'ptd', role: 'ATA', label: 'PTD', x: 84, y: 22 }
    ]
  },
  'campo-4-1-2-1-2': {
    id: 'campo-4-1-2-1-2',
    name: '4-1-2-1-2 (Losango / Camisa 10)',
    modality: 'campo',
    startersCount: 11,
    shortDesc: 'Meio em diamante com primeiro volante, dois meias e camisa 10 municiando 2 atacantes.',
    counts: { DEF: 4, MEI: 4, ATA: 2 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'GOL', x: 50, y: 90 },
      { id: 'le', role: 'DEF', label: 'LE', x: 14, y: 72 },
      { id: 'zag_e', role: 'DEF', label: 'ZAG E', x: 38, y: 76 },
      { id: 'zag_d', role: 'DEF', label: 'ZAG D', x: 62, y: 76 },
      { id: 'ld', role: 'DEF', label: 'LD', x: 86, y: 72 },
      { id: 'vol', role: 'MEI', label: 'VOL', x: 50, y: 58 },
      { id: 'mc_e', role: 'MEI', label: 'MC E', x: 30, y: 46 },
      { id: 'mc_d', role: 'MEI', label: 'MC D', x: 70, y: 46 },
      { id: 'mei', role: 'MEI', label: 'MOC', x: 50, y: 34 },
      { id: 'ata_1', role: 'ATA', label: 'ATA 1', x: 36, y: 18 },
      { id: 'ata_2', role: 'ATA', label: 'ATA 2', x: 64, y: 18 }
    ]
  },
  'campo-3-4-2-1': {
    id: 'campo-3-4-2-1',
    name: '3-4-2-1 (Dois Meias-Atacantes)',
    modality: 'campo',
    startersCount: 11,
    shortDesc: '3 zagueiros, alas nos corredores, dois camisas 10 armando juntos por dentro.',
    counts: { DEF: 3, MEI: 6, ATA: 1 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'GOL', x: 50, y: 90 },
      { id: 'zag_e', role: 'DEF', label: 'ZAG E', x: 26, y: 76 },
      { id: 'zag_c', role: 'DEF', label: 'ZAG C', x: 50, y: 78 },
      { id: 'zag_d', role: 'DEF', label: 'ZAG D', x: 74, y: 76 },
      { id: 'ala_e', role: 'MEI', label: 'ALA E', x: 12, y: 50 },
      { id: 'mc_1', role: 'MEI', label: 'MC 1', x: 38, y: 54 },
      { id: 'mc_2', role: 'MEI', label: 'MC 2', x: 62, y: 54 },
      { id: 'ala_d', role: 'MEI', label: 'ALA D', x: 88, y: 50 },
      { id: 'moe', role: 'MEI', label: 'MOE', x: 34, y: 34 },
      { id: 'mod', role: 'MEI', label: 'MOD', x: 66, y: 34 },
      { id: 'ca', role: 'ATA', label: 'CA', x: 50, y: 16 }
    ]
  },

  // Novas formações do Fut7
  'fut7-1-3-3': {
    id: 'fut7-1-3-3',
    name: '1-3-3 (Ataque Triplo)',
    modality: 'fut7',
    startersCount: 7,
    shortDesc: 'Base de 3 defensores com tridente agressivo na frente sem intermediária.',
    counts: { DEF: 3, MEI: 0, ATA: 3 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'GOL', x: 50, y: 88 },
      { id: 'def_e', role: 'DEF', label: 'DEF E', x: 24, y: 70 },
      { id: 'def_c', role: 'DEF', label: 'ZAG', x: 50, y: 74 },
      { id: 'def_d', role: 'DEF', label: 'DEF D', x: 76, y: 70 },
      { id: 'ata_e', role: 'ATA', label: 'ATA E', x: 22, y: 22 },
      { id: 'ata_c', role: 'ATA', label: 'CA', x: 50, y: 18 },
      { id: 'ata_d', role: 'ATA', label: 'ATA D', x: 78, y: 22 }
    ]
  },
  'fut7-1-4-2': {
    id: 'fut7-1-4-2',
    name: '1-4-2 (Ferrolho & Dupla de Frente)',
    modality: 'fut7',
    startersCount: 7,
    shortDesc: 'Linha de 4 blindada atrás e 2 atacantes rápidos escapando nos contra-ataques.',
    counts: { DEF: 4, MEI: 0, ATA: 2 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'GOL', x: 50, y: 88 },
      { id: 'le', role: 'DEF', label: 'LE', x: 14, y: 68 },
      { id: 'zag_1', role: 'DEF', label: 'ZAG 1', x: 38, y: 72 },
      { id: 'zag_2', role: 'DEF', label: 'ZAG 2', x: 62, y: 72 },
      { id: 'ld', role: 'DEF', label: 'LD', x: 86, y: 68 },
      { id: 'ata_1', role: 'ATA', label: 'ATA 1', x: 35, y: 20 },
      { id: 'ata_2', role: 'ATA', label: 'ATA 2', x: 65, y: 20 }
    ]
  },
  'fut7-1-2-1-2-1': {
    id: 'fut7-1-2-1-2-1',
    name: '1-2-1-2-1 (Árvore de Natal)',
    modality: 'fut7',
    startersCount: 7,
    shortDesc: 'Dois zagueiros, um volante protetor, dois meias ofensivos e um centroavante.',
    counts: { DEF: 2, MEI: 3, ATA: 1 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'GOL', x: 50, y: 88 },
      { id: 'zag_e', role: 'DEF', label: 'ZAG E', x: 32, y: 72 },
      { id: 'zag_d', role: 'DEF', label: 'ZAG D', x: 68, y: 72 },
      { id: 'vol', role: 'MEI', label: 'VOL', x: 50, y: 56 },
      { id: 'mei_e', role: 'MEI', label: 'MOE', x: 30, y: 38 },
      { id: 'mei_d', role: 'MEI', label: 'MOD', x: 70, y: 38 },
      { id: 'ata', role: 'ATA', label: 'ATA', x: 50, y: 18 }
    ]
  },
  'fut7-1-1-3-2': {
    id: 'fut7-1-1-3-2',
    name: '1-1-3-2 (Pressão com 2 na Frente)',
    modality: 'fut7',
    startersCount: 7,
    shortDesc: 'Linha de 3 meias sustentando dois atacantes velozes pressionando alto.',
    counts: { DEF: 1, MEI: 3, ATA: 2 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'GOL', x: 50, y: 88 },
      { id: 'fix', role: 'DEF', label: 'FIX', x: 50, y: 72 },
      { id: 'ala_e', role: 'MEI', label: 'ALA E', x: 20, y: 46 },
      { id: 'mei', role: 'MEI', label: 'MEI', x: 50, y: 44 },
      { id: 'ala_d', role: 'MEI', label: 'ALA D', x: 80, y: 46 },
      { id: 'ata_1', role: 'ATA', label: 'ATA 1', x: 34, y: 20 },
      { id: 'ata_2', role: 'ATA', label: 'ATA 2', x: 66, y: 20 }
    ]
  }
};

// ==========================================
// TÁTICAS DE ATAQUE & TÁTICAS DE DEFESA
// ==========================================
export interface TacticalStyleDef {
  id: string;
  name: string;
  icon: string;
  tag: string;
  badge?: string;
  description: string;
  badgeColor: string;
}

export const ATTACK_TACTICS: TacticalStyleDef[] = [
  {
    id: 'contra_ataque',
    name: 'Contra-Ataque Rápido',
    icon: '⚡',
    tag: 'Velocidade',
    description: 'Transição veloz e vertical em poucos toques, pegando o adversário desarmado.',
    badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/40'
  },
  {
    id: 'pressao_alta',
    name: 'Pressão Alta & Sufoco',
    icon: '🎯',
    tag: 'Sufoco',
    description: 'Linhas adiantadas pressionando a saída de bola do goleiro e da defesa rival.',
    badgeColor: 'bg-rose-500/20 text-rose-300 border-rose-500/40'
  },
  {
    id: 'posse_bola',
    name: 'Posse & Tabelas Curtas',
    icon: '🔄',
    tag: 'Tiki-Taka',
    description: 'Construção paciente com trocas curtas e aproximação, ditando o ritmo da partida.',
    badgeColor: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
  },
  {
    id: 'alas_abertos',
    name: 'Alas e Pontas Abertos',
    icon: '🏹',
    tag: 'Cruzamentos',
    description: 'Alargar o campo pelos corredores laterais com cruzamentos perigosos na área.',
    badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
  },
  {
    id: 'jogo_direto',
    name: 'Bolas Longas & Pivô',
    icon: '🚀',
    tag: 'Direto',
    description: 'Ligação direta rápida buscando o pivô ou centroavante de referência para escorar.',
    badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/40'
  },
  {
    id: 'ataque_total',
    name: 'Ataque Total / Pressão Máxima',
    icon: '🔥',
    tag: 'Ultra-Ofensivo',
    description: 'Todos avançam no apoio com volume maciço e superioridade numérica na área rival.',
    badgeColor: 'bg-orange-500/20 text-orange-300 border-orange-500/40'
  }
];

export const DEFENSE_TACTICS: TacticalStyleDef[] = [
  {
    id: 'retranca_baixa',
    name: 'Linha Baixa / Retranca de Aço',
    icon: '🧱',
    tag: 'Muralha',
    description: 'Área blindada com bloco recuado sem conceder espaços nem profundidade.',
    badgeColor: 'bg-blue-500/20 text-blue-300 border-blue-500/40'
  },
  {
    id: 'bloco_medio',
    name: 'Bloco Médio Equilibrado',
    icon: '⚖️',
    tag: 'Equilíbrio',
    description: 'Linhas compactas na intermediária fechando as linhas de passe centrais.',
    badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
  },
  {
    id: 'pressao_pos_perda',
    name: 'Pressão Pós-Perda (Gegenpress)',
    icon: '🥊',
    tag: 'Gegenpress',
    description: 'Bote imediato no adversário nos primeiros segundos após perder a bola.',
    badgeColor: 'bg-rose-500/20 text-rose-300 border-rose-500/40'
  },
  {
    id: 'homem_a_homem',
    name: 'Marcação Homem a Homem',
    icon: '🔒',
    tag: 'Individual',
    description: 'Colar e anular os principais articuladores e atacantes do time rival.',
    badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/40'
  },
  {
    id: 'linha_alta',
    name: 'Linha Alta / Impedimento',
    icon: '🚩',
    tag: 'Linha Alta',
    description: 'Zaga adiantada encurtando o campo e forçando o adversário a errar passes.',
    badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/40'
  },
  {
    id: 'cobertura_goleiro',
    name: 'Goleiro Líbero / Cobertura',
    icon: '🧤',
    tag: 'Líbero',
    description: 'Goleiro jogando adiantado limpando todas as bolas enfiadas nas costas da defesa.',
    badgeColor: 'bg-teal-500/20 text-teal-300 border-teal-500/40'
  }
];

export function getAttackTactic(id?: string): TacticalStyleDef {
  return ATTACK_TACTICS.find((t) => t.id === id) || ATTACK_TACTICS[0];
}

export function getDefenseTactic(id?: string): TacticalStyleDef {
  return DEFENSE_TACTICS.find((t) => t.id === id) || DEFENSE_TACTICS[1];
}

export const DEFAULT_FORMATIONS_BY_MODALITY: Record<GameModality, string> = {
  futsal: 'futsal-1-2-1',
  fut7: 'fut7-1-2-3-1',
  campo: 'campo-4-3-3'
};

export function getFormationsForModality(modality: GameModality): MatchFormationDef[] {
  return Object.values(MATCH_FORMATIONS).filter((f) => f.modality === modality);
}

export function getMatchFormation(formationId?: string, modality: GameModality = 'fut7'): MatchFormationDef {
  if (formationId && MATCH_FORMATIONS[formationId]) {
    return MATCH_FORMATIONS[formationId];
  }
  // Try fallback by modality default
  const defaultId = DEFAULT_FORMATIONS_BY_MODALITY[modality] || 'fut7-1-2-3-1';
  return MATCH_FORMATIONS[defaultId] || MATCH_FORMATIONS['fut7-1-2-3-1'];
}

/**
 * Intelligent slot mapping: Assigns player userIds to the formation slots based on their
 * natural positions (GOL -> DEF -> MEI -> ATA) so the tactical visual pitch makes sense.
 */
export function mapPlayersToTacticalSlots(
  playerIds: string[],
  formation: MatchFormationDef,
  groupCards: Record<string, import('../types').PlayerCard>,
  existingSlots?: Record<string, string>
): Record<string, string> {
  const result: Record<string, string> = {};
  const assignedPlayers = new Set<string>();

  // If existing slots are valid for this formation, preserve them
  if (existingSlots) {
    formation.slots.forEach((slot) => {
      const uId = existingSlots[slot.id];
      if (uId && playerIds.includes(uId) && !assignedPlayers.has(uId)) {
        result[slot.id] = uId;
        assignedPlayers.add(uId);
      }
    });
  }

  const unassignedPlayers = playerIds.filter((id) => !assignedPlayers.has(id));

  // Partition unassigned by preferred role
  const gks = unassignedPlayers.filter((id) => {
    const c = groupCards[id];
    return c?.position === 'GOL' || c?.isGK;
  });
  const defs = unassignedPlayers.filter((id) => {
    const pos = groupCards[id]?.position as string | undefined;
    return (pos === 'DEF' || pos === 'ZAG' || pos === 'LAT') && !gks.includes(id);
  });
  const meis = unassignedPlayers.filter((id) => {
    const pos = groupCards[id]?.position as string | undefined;
    return (pos === 'MEI' || pos === 'VOL') && !gks.includes(id) && !defs.includes(id);
  });
  const atas = unassignedPlayers.filter((id) => {
    const pos = groupCards[id]?.position as string | undefined;
    return (pos === 'ATA' || pos === 'PIV') && !gks.includes(id) && !defs.includes(id) && !meis.includes(id);
  });
  const others = unassignedPlayers.filter(
    (id) => !gks.includes(id) && !defs.includes(id) && !meis.includes(id) && !atas.includes(id)
  );

  const poolsByRole: Record<'GOL' | 'DEF' | 'MEI' | 'ATA', string[]> = {
    GOL: [...gks],
    DEF: [...defs],
    MEI: [...meis],
    ATA: [...atas]
  };

  const generalPool = [...others];

  // Fill empty slots in formation
  formation.slots.forEach((slot) => {
    if (result[slot.id]) return;

    // First try exact role match
    let pickedId: string | undefined;
    if (poolsByRole[slot.role].length > 0) {
      pickedId = poolsByRole[slot.role].shift();
    } else if (generalPool.length > 0) {
      pickedId = generalPool.shift();
    } else {
      // Pick any remaining from other pools
      for (const role of ['MEI', 'DEF', 'ATA', 'GOL'] as const) {
        if (poolsByRole[role].length > 0) {
          pickedId = poolsByRole[role].shift();
          break;
        }
      }
    }

    if (pickedId) {
      result[slot.id] = pickedId;
      assignedPlayers.add(pickedId);
    }
  });

  return result;
}
