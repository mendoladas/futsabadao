export interface TotwFormationSlot {
  id: string;
  role: 'GOL' | 'DEF' | 'MEI' | 'ATA';
  label: string;
  x: number; // percentage 0-100 on the pitch (horizontal)
  y: number; // percentage 0-100 on the pitch (vertical from top)
}

export interface TotwFormationDef {
  id: string;
  name: string;
  shortDesc: string;
  counts: {
    GOL: number;
    DEF: number;
    MEI: number;
    ATA: number;
  };
  slots: TotwFormationSlot[];
}

/**
 * TACTICAL THRESHOLD CONSTANTS (Y percentage 0-100 from top of pitch)
 * - Above Pink Line (y <= 29%): ATA (Atacante)
 * - Between Pink & Green Line (29% < y < 68%): MEI (Meio-Campo)
 * - Below Green Line (y >= 68%): DEF (Defesa)
 * - Goal area (id === 'gol' or y >= 84% central): GOL (Goleiro)
 */
export const PINK_THRESHOLD_Y = 29;
export const GREEN_THRESHOLD_Y = 68;

export function determineRoleAndLabelFromCoords(
  id: string,
  x: number,
  y: number
): { role: 'GOL' | 'DEF' | 'MEI' | 'ATA'; label: string } {
  if (id === 'gol' || (y >= 84 && Math.abs(x - 50) <= 22)) {
    return { role: 'GOL', label: 'Goleiro' };
  }

  if (y <= PINK_THRESHOLD_Y) {
    let label = 'Centroavante';
    if (x < 32) label = 'Ponta Esquerda';
    else if (x > 68) label = 'Ponta Direita';
    else if (y <= 12) label = 'Pivô / Atacante';
    else label = 'Atacante';
    return { role: 'ATA', label };
  }

  if (y >= GREEN_THRESHOLD_Y) {
    let label = 'Zagueiro Central';
    if (x < 32) label = 'Lateral Esquerdo';
    else if (x > 68) label = 'Lateral Direito';
    else if (y >= 78) label = 'Zagueiro Fixo';
    else label = 'Defensor';
    return { role: 'DEF', label };
  }

  // MEI (29 < y < 68)
  let label = 'Meia Central';
  if (y >= 54) {
    if (x < 32) label = 'Volante Esquerdo';
    else if (x > 68) label = 'Volante Direito';
    else label = 'Volante Central';
  } else if (y <= 42) {
    if (x < 32) label = 'Meia-Atacante Esq';
    else if (x > 68) label = 'Meia-Atacante Dir';
    else label = 'Armador Ofensivo';
  } else {
    if (x < 32) label = 'Meia Esquerdo';
    else if (x > 68) label = 'Meia Direito';
    else label = 'Meia de Ligação';
  }

  return { role: 'MEI', label };
}

export function calculateFormationIdFromSlots(
  slots: Array<{ id: string; role?: 'GOL' | 'DEF' | 'MEI' | 'ATA'; x: number; y: number }>
): string {
  let defCount = 0;
  let meiCount = 0;
  let ataCount = 0;

  slots.forEach((s) => {
    if (s.id === 'gol') return;
    const computed = determineRoleAndLabelFromCoords(s.id, s.x, s.y);
    if (computed.role === 'DEF') defCount++;
    else if (computed.role === 'MEI') meiCount++;
    else if (computed.role === 'ATA') ataCount++;
    else if (s.y >= GREEN_THRESHOLD_Y) defCount++;
    else if (s.y <= PINK_THRESHOLD_Y) ataCount++;
    else meiCount++;
  });

  return `1-${defCount}-${meiCount}-${ataCount}`;
}

export const TOTW_FORMATIONS: Record<string, TotwFormationDef> = {
  '1-2-2-2': {
    id: '1-2-2-2',
    name: '1-2-2-2 Equilibrada',
    shortDesc: '2 Zagueiros, 2 Meias Abertos e 2 Atacantes',
    counts: { GOL: 1, DEF: 2, MEI: 2, ATA: 2 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'Goleiro', x: 50, y: 88 },
      { id: 'def1', role: 'DEF', label: 'Zagueiro Esq', x: 28, y: 74 },
      { id: 'def2', role: 'DEF', label: 'Zagueiro Dir', x: 72, y: 74 },
      { id: 'mei1', role: 'MEI', label: 'Meia Aberto Esq', x: 20, y: 48 },
      { id: 'mei2', role: 'MEI', label: 'Meia Aberto Dir', x: 80, y: 48 },
      { id: 'ata1', role: 'ATA', label: 'Atacante Esq', x: 30, y: 16 },
      { id: 'ata2', role: 'ATA', label: 'Atacante Dir', x: 70, y: 16 }
    ]
  },
  '1-1-4-1': {
    id: '1-1-4-1',
    name: '1-1-4-1 Losango no Meio',
    shortDesc: '1 Zagueiro Fixo, 4 Meio-Campistas bem espaçados e 1 Centroavante',
    counts: { GOL: 1, DEF: 1, MEI: 4, ATA: 1 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'Goleiro', x: 50, y: 88 },
      { id: 'def1', role: 'DEF', label: 'Zagueiro Fixo', x: 50, y: 75 },
      { id: 'mei1', role: 'MEI', label: 'Volante Central', x: 50, y: 58 },
      { id: 'mei2', role: 'MEI', label: 'Meia Esquerda', x: 18, y: 46 },
      { id: 'mei3', role: 'MEI', label: 'Meia Direita', x: 82, y: 46 },
      { id: 'mei4', role: 'MEI', label: 'Armador Ofensivo', x: 50, y: 35 },
      { id: 'ata1', role: 'ATA', label: 'Centroavante', x: 50, y: 15 }
    ]
  },
  '1-3-2-1': {
    id: '1-3-2-1',
    name: '1-3-2-1 Árvore Defensiva',
    shortDesc: '3 Defensores, 2 Meias Centrais e 1 Centroavante',
    counts: { GOL: 1, DEF: 3, MEI: 2, ATA: 1 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'Goleiro', x: 50, y: 88 },
      { id: 'def1', role: 'DEF', label: 'Lateral Esq', x: 18, y: 73 },
      { id: 'def2', role: 'DEF', label: 'Zagueiro Central', x: 50, y: 76 },
      { id: 'def3', role: 'DEF', label: 'Lateral Dir', x: 82, y: 73 },
      { id: 'mei1', role: 'MEI', label: 'Meia Central Esq', x: 30, y: 47 },
      { id: 'mei2', role: 'MEI', label: 'Meia Central Dir', x: 70, y: 47 },
      { id: 'ata1', role: 'ATA', label: 'Centroavante', x: 50, y: 16 }
    ]
  },
  '1-2-3-1': {
    id: '1-2-3-1',
    name: '1-2-3-1 Domínio do Meio',
    shortDesc: '2 Defensores, 3 Meio-Campistas e 1 Atacante',
    counts: { GOL: 1, DEF: 2, MEI: 3, ATA: 1 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'Goleiro', x: 50, y: 88 },
      { id: 'def1', role: 'DEF', label: 'Zagueiro Esq', x: 28, y: 74 },
      { id: 'def2', role: 'DEF', label: 'Zagueiro Dir', x: 72, y: 74 },
      { id: 'mei1', role: 'MEI', label: 'Ala Esquerdo', x: 18, y: 48 },
      { id: 'mei2', role: 'MEI', label: 'Armador Central', x: 50, y: 44 },
      { id: 'mei3', role: 'MEI', label: 'Ala Direito', x: 82, y: 48 },
      { id: 'ata1', role: 'ATA', label: 'Atacante', x: 50, y: 16 }
    ]
  },
  '1-3-1-2': {
    id: '1-3-1-2',
    name: '1-3-1-2 Solidez e Contra-Ataque',
    shortDesc: '3 Defensores, 1 Regista/Meia e 2 Atacantes',
    counts: { GOL: 1, DEF: 3, MEI: 1, ATA: 2 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'Goleiro', x: 50, y: 88 },
      { id: 'def1', role: 'DEF', label: 'Defensor Esq', x: 18, y: 73 },
      { id: 'def2', role: 'DEF', label: 'Zagueiro Central', x: 50, y: 76 },
      { id: 'def3', role: 'DEF', label: 'Defensor Dir', x: 82, y: 73 },
      { id: 'mei1', role: 'MEI', label: 'Meia Central', x: 50, y: 48 },
      { id: 'ata1', role: 'ATA', label: 'Atacante Esq', x: 30, y: 16 },
      { id: 'ata2', role: 'ATA', label: 'Atacante Dir', x: 70, y: 16 }
    ]
  },
  '1-1-3-2': {
    id: '1-1-3-2',
    name: '1-1-3-2 Ofensiva Dinâmica',
    shortDesc: '1 Líbero Fixo, 3 Meias e 2 Atacantes',
    counts: { GOL: 1, DEF: 1, MEI: 3, ATA: 2 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'Goleiro', x: 50, y: 88 },
      { id: 'def1', role: 'DEF', label: 'Líbero Fixo', x: 50, y: 75 },
      { id: 'mei1', role: 'MEI', label: 'Meia Esquerdo', x: 18, y: 48 },
      { id: 'mei2', role: 'MEI', label: 'Meia Central', x: 50, y: 44 },
      { id: 'mei3', role: 'MEI', label: 'Meia Direito', x: 82, y: 48 },
      { id: 'ata1', role: 'ATA', label: 'Atacante Esq', x: 30, y: 16 },
      { id: 'ata2', role: 'ATA', label: 'Atacante Dir', x: 70, y: 16 }
    ]
  },
  '1-2-1-3': {
    id: '1-2-1-3',
    name: '1-2-1-3 Pressão Alta & Tridente',
    shortDesc: '2 Zagueiros, 1 Meia e 3 Atacantes (Pontas + Centroavante)',
    counts: { GOL: 1, DEF: 2, MEI: 1, ATA: 3 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'Goleiro', x: 50, y: 88 },
      { id: 'def1', role: 'DEF', label: 'Zagueiro Esq', x: 28, y: 74 },
      { id: 'def2', role: 'DEF', label: 'Zagueiro Dir', x: 72, y: 74 },
      { id: 'mei1', role: 'MEI', label: 'Meia Central', x: 50, y: 49 },
      { id: 'ata1', role: 'ATA', label: 'Ponta Esquerda', x: 18, y: 18 },
      { id: 'ata2', role: 'ATA', label: 'Centroavante', x: 50, y: 14 },
      { id: 'ata3', role: 'ATA', label: 'Ponta Direita', x: 82, y: 18 }
    ]
  },
  '1-1-2-3': {
    id: '1-1-2-3',
    name: '1-1-2-3 Hiper Ofensiva',
    shortDesc: '1 Zagueiro Fixo, 2 Meias Centrais e 3 Atacantes',
    counts: { GOL: 1, DEF: 1, MEI: 2, ATA: 3 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'Goleiro', x: 50, y: 88 },
      { id: 'def1', role: 'DEF', label: 'Zagueiro Fixo', x: 50, y: 75 },
      { id: 'mei1', role: 'MEI', label: 'Meia Central Esq', x: 28, y: 49 },
      { id: 'mei2', role: 'MEI', label: 'Meia Central Dir', x: 72, y: 49 },
      { id: 'ata1', role: 'ATA', label: 'Ponta Esquerda', x: 18, y: 18 },
      { id: 'ata2', role: 'ATA', label: 'Centroavante', x: 50, y: 14 },
      { id: 'ata3', role: 'ATA', label: 'Ponta Direita', x: 82, y: 18 }
    ]
  },
  '1-3-3-0': {
    id: '1-3-3-0',
    name: '1-3-3-0 Falso 9 / Tique-Taca',
    shortDesc: '3 Defensores, 3 Meias de Alta Movimentação (sem atacante fixo)',
    counts: { GOL: 1, DEF: 3, MEI: 3, ATA: 0 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'Goleiro', x: 50, y: 88 },
      { id: 'def1', role: 'DEF', label: 'Defensor Esq', x: 18, y: 73 },
      { id: 'def2', role: 'DEF', label: 'Zagueiro Central', x: 50, y: 76 },
      { id: 'def3', role: 'DEF', label: 'Defensor Dir', x: 82, y: 73 },
      { id: 'mei1', role: 'MEI', label: 'Meia Esquerdo', x: 20, y: 46 },
      { id: 'mei2', role: 'MEI', label: 'Armador (Falso 9)', x: 50, y: 36 },
      { id: 'mei3', role: 'MEI', label: 'Meia Direito', x: 80, y: 46 }
    ]
  },
  '1-4-1-1': {
    id: '1-4-1-1',
    name: '1-4-1-1 Retranca & Transição',
    shortDesc: '4 Defensores em linha, 1 Volante/Armador e 1 Atacante',
    counts: { GOL: 1, DEF: 4, MEI: 1, ATA: 1 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'Goleiro', x: 50, y: 88 },
      { id: 'def1', role: 'DEF', label: 'Lateral Esq', x: 14, y: 73 },
      { id: 'def2', role: 'DEF', label: 'Zagueiro Esq', x: 38, y: 76 },
      { id: 'def3', role: 'DEF', label: 'Zagueiro Dir', x: 62, y: 76 },
      { id: 'def4', role: 'DEF', label: 'Lateral Dir', x: 86, y: 73 },
      { id: 'mei1', role: 'MEI', label: 'Meia Central', x: 50, y: 48 },
      { id: 'ata1', role: 'ATA', label: 'Atacante Veloz', x: 50, y: 16 }
    ]
  },
  '1-6-0-0': {
    id: '1-6-0-0',
    name: '1-6-0-0 Muralha Total',
    shortDesc: '1 Goleiro e 6 Defensores blindando a área',
    counts: { GOL: 1, DEF: 6, MEI: 0, ATA: 0 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'Goleiro', x: 50, y: 88 },
      { id: 'def1', role: 'DEF', label: 'Ala Esq', x: 12, y: 72 },
      { id: 'def2', role: 'DEF', label: 'Lateral Esq', x: 27, y: 75 },
      { id: 'def3', role: 'DEF', label: 'Zagueiro Central Esq', x: 42, y: 77 },
      { id: 'def4', role: 'DEF', label: 'Zagueiro Central Dir', x: 58, y: 77 },
      { id: 'def5', role: 'DEF', label: 'Lateral Dir', x: 73, y: 75 },
      { id: 'def6', role: 'DEF', label: 'Ala Dir', x: 88, y: 72 }
    ]
  },
  '1-0-0-6': {
    id: '1-0-0-6',
    name: '1-0-0-6 Rolo Compressor',
    shortDesc: '1 Goleiro e 6 Atacantes em pressão total no ataque',
    counts: { GOL: 1, DEF: 0, MEI: 0, ATA: 6 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'Goleiro', x: 50, y: 88 },
      { id: 'ata1', role: 'ATA', label: 'Ponta Extremo Esq', x: 12, y: 18 },
      { id: 'ata2', role: 'ATA', label: 'Ponta Esq', x: 27, y: 15 },
      { id: 'ata3', role: 'ATA', label: 'Centroavante 1', x: 42, y: 13 },
      { id: 'ata4', role: 'ATA', label: 'Centroavante 2', x: 58, y: 13 },
      { id: 'ata5', role: 'ATA', label: 'Ponta Dir', x: 73, y: 15 },
      { id: 'ata6', role: 'ATA', label: 'Ponta Extremo Dir', x: 88, y: 18 }
    ]
  },
  '1-0-6-0': {
    id: '1-0-6-0',
    name: '1-0-6-0 Domínio Total do Meio',
    shortDesc: '1 Goleiro e 6 Meio-Campistas com posse absoluta',
    counts: { GOL: 1, DEF: 0, MEI: 6, ATA: 0 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'Goleiro', x: 50, y: 88 },
      { id: 'mei1', role: 'MEI', label: 'Ala Aberto Esq', x: 14, y: 48 },
      { id: 'mei2', role: 'MEI', label: 'Volante Esq', x: 30, y: 58 },
      { id: 'mei3', role: 'MEI', label: 'Volante Dir', x: 70, y: 58 },
      { id: 'mei4', role: 'MEI', label: 'Armador Esq', x: 35, y: 38 },
      { id: 'mei5', role: 'MEI', label: 'Armador Dir', x: 65, y: 38 },
      { id: 'mei6', role: 'MEI', label: 'Ala Aberto Dir', x: 86, y: 48 }
    ]
  },
  '1-3-0-3': {
    id: '1-3-0-3',
    name: '1-3-0-3 Ligação Direta',
    shortDesc: '3 Defensores e 3 Atacantes sem meio-campo intermediário',
    counts: { GOL: 1, DEF: 3, MEI: 0, ATA: 3 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'Goleiro', x: 50, y: 88 },
      { id: 'def1', role: 'DEF', label: 'Lateral Esq', x: 18, y: 73 },
      { id: 'def2', role: 'DEF', label: 'Zagueiro Central', x: 50, y: 76 },
      { id: 'def3', role: 'DEF', label: 'Lateral Dir', x: 82, y: 73 },
      { id: 'ata1', role: 'ATA', label: 'Ponta Esquerda', x: 18, y: 16 },
      { id: 'ata2', role: 'ATA', label: 'Centroavante', x: 50, y: 13 },
      { id: 'ata3', role: 'ATA', label: 'Ponta Direita', x: 82, y: 16 }
    ]
  },
  '1-5-1-0': {
    id: '1-5-1-0',
    name: '1-5-1-0 Cadeado e Distribuidor',
    shortDesc: '5 Defensores e 1 Meia organizador',
    counts: { GOL: 1, DEF: 5, MEI: 1, ATA: 0 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'Goleiro', x: 50, y: 88 },
      { id: 'def1', role: 'DEF', label: 'Ala Esq', x: 15, y: 72 },
      { id: 'def2', role: 'DEF', label: 'Zagueiro Esq', x: 32, y: 75 },
      { id: 'def3', role: 'DEF', label: 'Líbero Central', x: 50, y: 77 },
      { id: 'def4', role: 'DEF', label: 'Zagueiro Dir', x: 68, y: 75 },
      { id: 'def5', role: 'DEF', label: 'Ala Dir', x: 85, y: 72 },
      { id: 'mei1', role: 'MEI', label: 'Regista / Maestro', x: 50, y: 48 }
    ]
  },
  '1-0-1-5': {
    id: '1-0-1-5',
    name: '1-0-1-5 Artilharia Pesada',
    shortDesc: '1 Meia lançador e 5 Atacantes na área',
    counts: { GOL: 1, DEF: 0, MEI: 1, ATA: 5 },
    slots: [
      { id: 'gol', role: 'GOL', label: 'Goleiro', x: 50, y: 88 },
      { id: 'mei1', role: 'MEI', label: 'Garçom / Meia Lançador', x: 50, y: 48 },
      { id: 'ata1', role: 'ATA', label: 'Ponta Aberto Esq', x: 15, y: 18 },
      { id: 'ata2', role: 'ATA', label: 'Atacante Interno Esq', x: 32, y: 15 },
      { id: 'ata3', role: 'ATA', label: 'Centroavante Fixo', x: 50, y: 13 },
      { id: 'ata4', role: 'ATA', label: 'Atacante Interno Dir', x: 68, y: 15 },
      { id: 'ata5', role: 'ATA', label: 'Ponta Aberto Dir', x: 85, y: 18 }
    ]
  }
};

export const DEFAULT_TOTW_FORMATION_ID = '1-2-2-2';

/**
 * Resolves or dynamically builds a TotwFormationDef.
 * Supports custom slot coordinates and dynamic 1-D-M-A patterns.
 * Strictly guarantees exactly 7 slots on the pitch at all times.
 */
export function getTotwFormation(
  formationId?: string,
  customPositions?: Record<string, { x: number; y: number; role?: 'GOL' | 'DEF' | 'MEI' | 'ATA'; label?: string }>
): TotwFormationDef {
  const baseDef = (formationId && TOTW_FORMATIONS[formationId])
    ? TOTW_FORMATIONS[formationId]
    : TOTW_FORMATIONS[DEFAULT_TOTW_FORMATION_ID];

  // If custom positions are provided, dynamically map slots with calculated roles & labels
  // Strictly enforce exactly 7 slots: 1 GOL + 6 outfield slots
  if (customPositions && Object.keys(customPositions).length > 0) {
    const slots: TotwFormationSlot[] = [];
    const usedIds = new Set<string>();

    // 1. Process GK slot first (id 'gol' or designated GK position)
    if (customPositions['gol']) {
      const custom = customPositions['gol'];
      slots.push({
        id: 'gol',
        x: custom.x,
        y: custom.y,
        role: 'GOL',
        label: custom.label || 'Goleiro'
      });
      usedIds.add('gol');
    } else {
      const gkBase = baseDef.slots.find((s) => s.id === 'gol') || { id: 'gol', role: 'GOL' as const, label: 'Goleiro', x: 50, y: 88 };
      slots.push({
        id: 'gol',
        x: gkBase.x,
        y: gkBase.y,
        role: 'GOL',
        label: gkBase.label || 'Goleiro'
      });
      usedIds.add('gol');
    }

    // 2. Process custom positions matching baseDef outfield slots
    baseDef.slots.forEach((s) => {
      if (s.id !== 'gol' && slots.length < 7 && customPositions[s.id] && !usedIds.has(s.id)) {
        const custom = customPositions[s.id];
        const computed = determineRoleAndLabelFromCoords(s.id, custom.x, custom.y);
        slots.push({
          id: s.id,
          x: custom.x,
          y: custom.y,
          role: computed.role,
          label: custom.label || computed.label
        });
        usedIds.add(s.id);
      }
    });

    // 3. Add any remaining outfield entries from customPositions until strictly 7 slots are reached
    Object.entries(customPositions).forEach(([id, custom]) => {
      if (id !== 'gol' && slots.length < 7 && !usedIds.has(id)) {
        const computed = determineRoleAndLabelFromCoords(id, custom.x, custom.y);
        slots.push({
          id,
          x: custom.x,
          y: custom.y,
          role: computed.role,
          label: custom.label || computed.label
        });
        usedIds.add(id);
      }
    });

    // 4. If still under 7 slots, fill remaining from baseDef slots
    baseDef.slots.forEach((s) => {
      if (slots.length < 7 && !usedIds.has(s.id)) {
        const computed = determineRoleAndLabelFromCoords(s.id, s.x, s.y);
        slots.push({
          ...s,
          role: computed.role,
          label: computed.label
        });
        usedIds.add(s.id);
      }
    });

    // Strictly clamp to 7 slots
    const finalSlots = slots.slice(0, 7);

    const dynamicId = calculateFormationIdFromSlots(finalSlots);
    const defCount = finalSlots.filter((s) => s.id !== 'gol' && s.role === 'DEF').length;
    const meiCount = finalSlots.filter((s) => s.role === 'MEI').length;
    const ataCount = finalSlots.filter((s) => s.role === 'ATA').length;

    return {
      id: dynamicId,
      name: `${dynamicId} (Personalizada)`,
      shortDesc: `Formação Tática Livre com ${defCount} Defensores, ${meiCount} Meias e ${ataCount} Atacantes`,
      counts: {
        GOL: 1,
        DEF: defCount,
        MEI: meiCount,
        ATA: ataCount
      },
      slots: finalSlots
    };
  }

  if (formationId && TOTW_FORMATIONS[formationId]) {
    return TOTW_FORMATIONS[formationId];
  }

  return TOTW_FORMATIONS[DEFAULT_TOTW_FORMATION_ID];
}

/**
 * Checks if a player card is eligible for a tactical TOTW role.
 * Ensures Goalkeepers don't flood outfield slots, and outfield positions
 * strictly match their primary or secondary position.
 */
export function isPlayerEligibleForTotwRole(
  card: { position?: string; secondaryPosition?: string; isGK?: boolean } | null | undefined,
  role: 'GOL' | 'DEF' | 'MEI' | 'ATA',
  isRotatingGk?: boolean
): boolean {
  if (!card) return false;
  const pos = (card.position || '').toUpperCase();
  const sec = (card.secondaryPosition || '').toUpperCase();

  if (role === 'GOL') {
    return Boolean(card.isGK || pos === 'GOL' || sec === 'GOL' || isRotatingGk);
  }

  // If player is a dedicated pure GK and not a rotating GK, they are NOT eligible for line positions
  if (card.isGK && pos === 'GOL' && !sec && !isRotatingGk) {
    return false;
  }

  if (role === 'DEF') {
    const defPositions = ['DEF', 'LAT', 'VOL', 'ZAG', 'LE', 'LD', 'CB', 'LB', 'RB', 'LIV', 'FIXO'];
    return defPositions.includes(pos) || (sec ? defPositions.includes(sec) : false);
  }

  if (role === 'MEI') {
    const midPositions = ['MEI', 'VOL', 'MC', 'CAM', 'CDM', 'CM', 'LM', 'RM', 'ALA', 'ME', 'MD'];
    return midPositions.includes(pos) || (sec ? midPositions.includes(sec) : false);
  }

  if (role === 'ATA') {
    const attPositions = ['ATA', 'PE', 'PD', 'CA', 'ST', 'CF', 'LW', 'RW', 'SA', 'PONTA'];
    return attPositions.includes(pos) || (sec ? attPositions.includes(sec) : false);
  }

  return false;
}


