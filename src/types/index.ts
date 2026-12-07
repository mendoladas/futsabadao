export type PitchPosition = 'GOL' | 'DEF' | 'LAT' | 'VOL' | 'MEI' | 'ATA';

export type CardSpecialTier = 'none' | 'icon' | 'totw' | 'evento' | 'tots' | 'totm' | 'surprise' | 'motm';

export type PlayStyleCategory = 'chute' | 'remate' | 'passe' | 'defesa' | 'controlo' | 'fisico' | 'gk';

export type PlayStyleTier = 'normal' | 'plus';

export interface CardPlayStyle {
  id: string;
  tier: PlayStyleTier;
}

export interface PlayStyleDefinition {
  id: string;
  name: string;
  category: PlayStyleCategory;
  categoryName: string;
  description: string;
  isGK?: boolean;
}

export const PLAYSTYLE_CATEGORIES: { id: PlayStyleCategory; name: string }[] = [
  { id: 'chute', name: 'Chute' },
  { id: 'passe', name: 'Passe' },
  { id: 'defesa', name: 'Defesa' },
  { id: 'controlo', name: 'Controlo de Bola' },
  { id: 'fisico', name: 'Físico' },
  { id: 'gk', name: 'Guarda-Redes' },
];

export const PLAYSTYLES_LIST: PlayStyleDefinition[] = [
  // CHUTE
  {
    id: 'remate_jeito',
    name: 'Chute Colocado',
    category: 'chute',
    categoryName: 'Chute',
    description: 'Executa finalizações colocadas com curva acentuada e máxima precisão no canto do gol.',
  },
  {
    id: 'remate_chapeu',
    name: 'Chute por Cobertura',
    category: 'chute',
    categoryName: 'Chute',
    description: 'Executa cavadinhas e toques por cobertura rápidos com trajetória parabólica perfeita.',
  },
  {
    id: 'remate_potente',
    name: 'Chute Potente',
    category: 'chute',
    categoryName: 'Chute',
    description: 'Dispara chutes de alta potência e velocidade insana de média e longa distância.',
  },
  {
    id: 'pontaria_afinada',
    name: 'Pontaria Afinada',
    category: 'chute',
    categoryName: 'Chute',
    description: 'Bolas paradas e cobranças de falta diretas executadas com curva e precisão cirúrgica.',
  },
  {
    id: 'acrobatico',
    name: 'Acrobático',
    category: 'chute',
    categoryName: 'Chute',
    description: 'Finalizações em voleios, bicicletas e movimentos aéreos plásticos com alta taxa de acerto.',
  },
  {
    id: 'cabeceamento_precisao',
    name: 'Cabeceamento de Precisão',
    category: 'chute',
    categoryName: 'Chute',
    description: 'Cabeceios ofensivos com força elevada e mira no contrapé do goleiro.',
  },
  {
    id: 'remate_rasteiro',
    name: 'Chute Rasteiro Potente',
    category: 'chute',
    categoryName: 'Chute',
    description: 'Chutes rasteiros secos e potentes que dificultam a queda do goleiro.',
  },

  // PASSE
  {
    id: 'passe_incisivo',
    name: 'Passe Incisivo',
    category: 'passe',
    categoryName: 'Passe',
    description: 'Passes em profundidade que rasgam as linhas de defesa na corrida do atacante.',
  },
  {
    id: 'passe_picado',
    name: 'Passe Picado',
    category: 'passe',
    categoryName: 'Passe',
    description: 'Passes rasteiros com velocidade extrema sem que a bola quique ou perca controle.',
  },
  {
    id: 'passe_longo',
    name: 'Passe Longo',
    category: 'passe',
    categoryName: 'Passe',
    description: 'Lançamentos e viradas de jogo longas teleguiadas com queda suave no pé do companheiro.',
  },
  {
    id: 'tiki_taka',
    name: 'Tiki Taka',
    category: 'passe',
    categoryName: 'Passe',
    description: 'Tabelas rápidas de primeira com dinâmica acelerada e visão de jogo aguçada.',
  },
  {
    id: 'passe_efeito',
    name: 'Passe em Efeito',
    category: 'passe',
    categoryName: 'Passe',
    description: 'Cruzamentos e passes laterais com curva perigosa contornando os defensores.',
  },
  {
    id: 'inventivo',
    name: 'Inventivo',
    category: 'passe',
    categoryName: 'Passe',
    description: 'Passes criativos e imprevisíveis de calcanhar, letra e toques de improviso.',
  },

  // DEFESA
  {
    id: 'encarar',
    name: 'Encarar',
    category: 'defesa',
    categoryName: 'Defesa',
    description: 'Marcação cerrada e ágil no mano a mano 1x1 sem perder a postura defensiva.',
  },
  {
    id: 'bloquear',
    name: 'Bloquear',
    category: 'defesa',
    categoryName: 'Defesa',
    description: 'Maior alcance de pernas e bloqueio automático de chutes e cruzamentos adversários.',
  },
  {
    id: 'intercetar',
    name: 'Intercetar',
    category: 'defesa',
    categoryName: 'Defesa',
    description: 'Leitura tática para interceptar passes e reter o domínio da bola imediatamente.',
  },
  {
    id: 'antecipa',
    name: 'Antecipa',
    category: 'defesa',
    categoryName: 'Defesa',
    description: 'Desarmes limpos no tempo exato, arrancando a bola sem cometer faltas.',
  },
  {
    id: 'des_carrinho',
    name: 'Des. Carrinho',
    category: 'defesa',
    categoryName: 'Defesa',
    description: 'Carrinhos defensivos com alcance ampliado e retenção da posse no corte.',
  },
  {
    id: 'fortaleza_aerea',
    name: 'Fortaleza Aérea',
    category: 'defesa',
    categoryName: 'Defesa',
    description: 'Impulsão fantástica e dominância física para ganhar disputas aéreas de cabeça.',
  },

  // CONTROLO DE BOLA
  {
    id: 'tecnicista',
    name: 'Tecnicista',
    category: 'controlo',
    categoryName: 'Controlo de Bola',
    description: 'Condução colada ao pé com giros rápidos e controle refinado em espaços curtos.',
  },
  {
    id: 'rapidez',
    name: 'Rapidez',
    category: 'controlo',
    categoryName: 'Controlo de Bola',
    description: 'Drible em alta velocidade com grande facilidade para mudar de direção em progressão.',
  },
  {
    id: 'primeiro_toque',
    name: 'Primeiro Toque',
    category: 'controlo',
    categoryName: 'Controlo de Bola',
    description: 'Domina qualquer bola difícil ou lançamento sem deixá-la escapar do controle.',
  },
  {
    id: 'ilusionista',
    name: 'Ilusionista',
    category: 'controlo',
    categoryName: 'Controlo de Bola',
    description: 'Executa fintas, canetas e dribles desconcertantes deixando o marcador desequilibrado.',
  },
  {
    id: 'pressao_comprovada',
    name: 'Pressão Comprovada',
    category: 'controlo',
    categoryName: 'Controlo de Bola',
    description: 'Protege a posse com o corpo e mantém a bola segura mesmo sob pressão dobrada.',
  },
  {
    id: 'pes_rapidos',
    name: 'Pés Rápidos',
    category: 'controlo',
    categoryName: 'Controlo de Bola',
    description: 'Arrancada explosiva no primeiro passo (foguete 🚀), ganhando vantagem instantânea.',
  },
  {
    id: 'implacavel',
    name: 'Implacável',
    category: 'controlo',
    categoryName: 'Controlo de Bola',
    description: 'Fôlego inesgotável e recuperação acelerada de energia durante toda a partida.',
  },

  // FÍSICO
  {
    id: 'duro',
    name: 'Duro',
    category: 'fisico',
    categoryName: 'Físico',
    description: 'Força bruta e solidez nos choques corporais, vencendo disputas ombro a ombro.',
  },
  {
    id: 'lancamento_comprido',
    name: 'Lançamento Comprido',
    category: 'fisico',
    categoryName: 'Físico',
    description: 'Arremesso lateral com alcance longo jogando a bola direto no coração da área.',
  },
  {
    id: 'vanguardista',
    name: 'Vanguardista',
    category: 'fisico',
    categoryName: 'Físico',
    description: 'Maestria em chutes e passes de trivela com a parte externa do pé.',
  },
  {
    id: 'dominancia',
    name: 'Dominância',
    category: 'fisico',
    categoryName: 'Físico',
    description: 'Presença física dominante que intimida adversários e garante estabilidade nas jogadas.',
  },

  // GUARDA-REDES
  {
    id: 'lancamento_distante',
    name: 'Lançamento Distante',
    category: 'gk',
    categoryName: 'Guarda-Redes',
    description: 'Reposição rápida com as mãos lançando contra-ataques mortais até o meio-campo.',
    isGK: true,
  },
  {
    id: 'trabalho_pes',
    name: 'Trabalho de Pés',
    category: 'gk',
    categoryName: 'Guarda-Redes',
    description: 'Reflexos apurados com os pés para salvar chutes rasteiros à queima-roupa.',
    isGK: true,
  },
  {
    id: 'conquista_cruzamentos',
    name: 'Conquista Cruzamentos',
    category: 'gk',
    categoryName: 'Guarda-Redes',
    description: 'Saídas seguras pelo alto para socar ou agarrar bolas cruzadas na pequena área.',
    isGK: true,
  },
  {
    id: 'mancha_1x1',
    name: 'Mancha 1x1',
    category: 'gk',
    categoryName: 'Guarda-Redes',
    description: 'Fecha o ângulo com velocidade e técnica de mancha em duelos mano a mano.',
    isGK: true,
  },
  {
    id: 'alcance_maior',
    name: 'Alcance Maior',
    category: 'gk',
    categoryName: 'Guarda-Redes',
    description: 'Envergadura e impulsão estendida para buscar finalizações no ângulo.',
    isGK: true,
  },
  {
    id: 'defletor',
    name: 'Defletor',
    category: 'gk',
    categoryName: 'Guarda-Redes',
    description: 'Espalma chutes fortes para as laterais, evitando rebotes perigosos na área.',
    isGK: true,
  },
];

export function getPlayStyleById(id: string): PlayStyleDefinition | undefined {
  return PLAYSTYLES_LIST.find((ps) => ps.id === id);
}

export interface MatchNotificationSettings {
  enabled: boolean; // Master toggle de lembretes
  remindMatchDay: boolean; // Lembrete na véspera / dia do racha
  remindPendingMvp: boolean; // Lembrete caso não tenha votado no Craque da Partida (MVP)
  remindPendingTotw: boolean; // Lembrete caso não tenha votado no Time da Semana (TOTW)
  preferredTime?: string; // Horário preferido (ex: "10:00", "18:00")
  frequency?: 'always' | 'match_day_only'; // Apenas no dia do racha ou sempre que houver pendência
  soundEnabled?: boolean; // Tocar efeito sonoro de notificação
  lastSimulatedPushAt?: number; // Timestamp do último push simulado recebido
}

export interface UserProfile {
  id: string;
  uid: string;
  name: string;
  nick: string;
  email: string;
  photo: string;
  bio?: string;
  isGuest?: boolean; // Perfil de membro convidado/avulso gerado pela administração
  createdBy?: string; // UID do administrador que gerou este perfil convidado
  notificationSettings?: MatchNotificationSettings;
  createdAt: number;
  updatedAt?: number;
}

export interface OutfieldAttributes {
  PAC: number; // Ritmo
  SHO: number; // Finalização
  PAS: number; // Passe
  CON: number; // Condução
  DEF: number; // Defesa
  PHY: number; // Físico
  DRI?: number; // Compatibilidade com registros legados
}

export interface GoalkeeperAttributes {
  DIV: number; // Elasticidade
  HAN: number; // Agarrar
  KIC: number; // Chute
  REF: number; // Reflexos
  POS: number; // Posicionamento
  SPE?: number; // Velocidade / Saída do gol
}

export interface TotwVoteBallot {
  voterId: string;
  slots?: Record<string, string>; // slotId -> candidateUserId (dynamic per formation)
  formation?: string;
  gol?: string;
  def1?: string;
  def2?: string;
  def3?: string;
  def4?: string;
  mei1?: string;
  mei2?: string;
  mei3?: string;
  mei4?: string;
  ata1?: string;
  ata2?: string;
  ata3?: string;
  votedAt: number;
}

export interface TotwLineup {
  formation?: string;
  slots?: Record<string, string>; // slotId -> winnerUserId (dynamic per formation)
  customPositions?: Record<string, { x: number; y: number; role?: 'GOL' | 'DEF' | 'MEI' | 'ATA'; label?: string }>;
  gol?: string;
  def1?: string;
  def2?: string;
  def3?: string;
  def4?: string;
  mei1?: string;
  mei2?: string;
  mei3?: string;
  mei4?: string;
  ata1?: string;
  ata2?: string;
  ata3?: string;
}

export interface TotwHistoryRecord {
  id: string;
  round: number;
  formation?: string;
  publishedAt: number;
  lineup: TotwLineup;
  winners: string[];
  votesCount: number;
}

export interface PendingMvpReward {
  id: string; // matchId_rank
  matchId: string;
  matchDate?: string;
  matchTeams?: string;
  rank: 1 | 2 | 3;
  rewardType?: 'mvp' | 'surprise';
  pointsTotal: number; // 3 for 1st, 2 for 2nd, 1 for 3rd, 1 for surprise
  pointsRemaining: number;
  awardedAt: number;
  claimed?: boolean;
}

export interface PlayerCard {
  userId: string;
  name?: string;
  overall?: number;
  position: PitchPosition;
  secondaryPosition?: string;
  isGK: boolean;
  nationality: string; // ISO-2 lowercase e.g. "br", "ar"
  clubLogo: string;
  photo: string;
  special: CardSpecialTier;
  totwExpiresAt?: number; // Timestamp de expiração da carta TOTW (7 dias após ganhar)
  totwAwardedAt?: number;
  totwCount?: number; // Total de vezes eleito TOTW
  totmExpiresAt?: number; // Timestamp de expiração da carta TOTM (30 dias após ganhar)
  totmAwardedAt?: number;
  totmCount?: number; // Total de vezes eleito TOTM
  totsExpiresAt?: number; // Timestamp de expiração da carta TOTS (30 dias após ganhar - reservado)
  totsAwardedAt?: number;
  totsCount?: number; // Total de vezes eleito TOTS (histórico)
  surpriseExpiresAt?: number;
  surpriseAwardedAt?: number;
  surpriseCount?: number; // Total de vezes eleito A Surpresa do Jogo
  motmExpiresAt?: number; // Expiração da carta Melhores da Partida (expira quando a próxima partida é finalizada)
  motmAwardedAt?: number;
  motmRank?: 1 | 2 | 3; // 1º, 2º ou 3º melhor da partida
  mvpCount?: number; // Total de vezes eleito MVP
  pendingMvpRewards?: PendingMvpReward[]; // Recompensas de atributos pendentes do MVP / Craques / Surpresa
  advanced: boolean;
  height?: number; // Altura em cm (ex: 178)
  weight?: number; // Peso em kg (ex: 74)
  playstyles?: CardPlayStyle[]; // Estilos de jogo (PlayStyles e PlayStyle+)
  attrs: OutfieldAttributes;
  gkAttrs: GoalkeeperAttributes;
  sub: Record<string, number>;
  gkSub: Record<string, number>;
  eventPrimaryColor?: string;
  eventSecondaryColor?: string;
  statsInitialized?: boolean;
  isInjured?: boolean; // Se o jogador está lesionado / no Departamento Médico
  injuredAt?: number; // Timestamp em que a lesão foi ativada
  dribbleAccum?: { count4: number; count2: number };
  defenseAccum?: { count4: number; count2: number };
  consecutiveMatchesWithoutGA?: number; // Seca de gols/assistências para MEI/ATA
  isGuest?: boolean; // Carta de atleta convidado gerada sem login
  createdBy?: string; // UID do criador deste perfil
  createdAt?: number;
  evolutionHistory?: Array<{
    matchId: string;
    date: string;
    summary: string;
    ovrBefore: number;
    ovrAfter: number;
    ts: number;
  }>;
  updatedAt?: number;
}

export interface ActiveMatchDraft {
  step: 3 | 4; // 3 = Times Sorteados (pré-jogo), 4 = Partida Ao Vivo
  date: string;
  time: string;
  presentIds: string[];
  teamAName: string;
  teamBName: string;
  teamA: string[];
  teamB: string[];
  bench: string[];
  benchA?: string[];
  benchB?: string[];
  slotsA?: Record<string, string>; // slotId -> userId for team A on pitch
  slotsB?: Record<string, string>; // slotId -> userId for team B on pitch
  formationA?: string;
  formationB?: string;
  attackTacticA?: string; // Tática ofensiva do Time A
  defenseTacticA?: string; // Tática defensiva do Time A
  attackTacticB?: string; // Tática ofensiva do Time B
  defenseTacticB?: string; // Tática defensiva do Time B
  gameMode?: 'futsal' | 'fut7' | 'campo'; // Modalidade: Futsal (5v5), Fut7 (7v7), Futebol de Campo (11v11)
  chemLinksA?: Array<{ id: string; from: string; to: string; type: 'green' | 'yellow' | 'red' }>;
  chemLinksB?: Array<{ id: string; from: string; to: string; type: 'green' | 'yellow' | 'red' }>;
  avgA: number;
  avgB: number;
  scoreA: number;
  scoreB: number;
  events: MatchEvent[];
  isImprovised?: boolean; // Partida improvisada (sem MVP e sem TOTW)
  matchType?: 'official' | 'improvised';
  startedAt?: number;
  updatedAt?: number;
}

export interface FutsabadaoGroup {
  id: string;
  name: string;
  code: string;
  ownerId: string;
  moderators: string[];
  memberIds: string[];
  weeklyRsvpIds?: string[]; // Candidate player userIds for the next week match
  weeklyRsvpRoles?: Record<string, 'GOL' | 'LINHA'>; // Função temporária escolhida para o jogo (GOL ou LINHA)
  injuredPlayerIds?: string[]; // Ids dos membros atualmente marcados como lesionados (DM)
  rotatingGkEnabled?: boolean; // Se o rodízio no gol está ativado
  rotatingGkUserIds?: string[]; // Ids dos membros marcados para revezamento no gol quando faltar goleiro
  totwFormation?: string; // Formação tática ativa para o TOTW (ex: '1-2-2-2', '1-2-3-1', etc.)
  totwCustomPositions?: Record<string, { x: number; y: number; role?: 'GOL' | 'DEF' | 'MEI' | 'ATA'; label?: string }>; // Posições customizadas arrastadas no campinho
  currentTotw?: TotwHistoryRecord | null; // Seleção da semana atual exibida no painel
  totwVotes?: Record<string, TotwVoteBallot>; // voterId -> voto
  totwRound?: number; // Contador de semanas de TOTW (1, 2, 3, 4...)
  totwDeadline?: string | number; // Data/hora limite de encerramento da votação
  totsHistory?: Array<{
    cycle: number;
    awardedAt: number;
    winners: string[];
    status?: 'completed' | 'cancelled' | 'invalid' | 'in_progress';
    cancelledAt?: number;
    cancelledBy?: string;
    cancellationReason?: string;
  }>; // Histórico de premiações TOTS a cada 4 jogos
  totsSuspended?: boolean; // Se o TOTS está temporariamente cancelado aguardando votação reiniciada do TOTW
  totsAwaitingTotwRound?: number; // Rodada do TOTW que foi reiniciada e está pendente de nova apuração
  totsSuspendedReason?: string; // Motivo da suspensão/cancelamento temporário do TOTS
  totsStatus?: 'active' | 'cancelled' | 'invalid' | 'in_progress' | 'completed'; // Status geral do TOTS
  totsResetTriggeredAt?: number; // Momento em que o administrador acionou o reset da semana
  totsResetTriggeredBy?: string; // Nome ou ID do administrador que acionou o reset
  totsCycleStatus?: Record<number, 'active' | 'cancelled' | 'invalid' | 'in_progress' | 'completed'>; // Status de cada ciclo do TOTS
  totwHistory?: TotwHistoryRecord[]; // Histórico permanente de seleções da semana
  adminCouncilSession?: AdminCouncilSession | null;
  customRoles?: CustomRole[];
  siteThemeSettings?: SiteThemeSettings;
  customChemLinks?: ChemLink[];
  activeMatchDraft?: ActiveMatchDraft | null;
  synergyMatrix?: Record<string, Record<string, number>>; // custom learned pairwise synergy (0-100)
  customAwards?: CustomGroupAward[]; // Premiações manuais personalizadas criadas pela liderança
  allowModeratorsCustomAwards?: boolean; // Permite que moderadores visualizem/gerenciem a aba de Premiações
  seasonTotsConfig?: SeasonTotsConfig; // Configuração do evento/slot de TOTS da temporada completa
  teamSquadPhoto?: string; // Foto oficial do elenco/time para amistosos
  teamSquadPhotoPosition?: 'center' | 'top' | 'bottom'; // Enquadramento da foto no cabeçalho
  teamSquadPhotoFit?: 'cover' | 'contain'; // Modo de exibição: preencher ou exibir inteira
  teamLogoUrl?: string; // Brasão/escudo do time
  createdAt: number;
  updatedAt?: number;
}

export interface SeasonTotsConfig {
  enabled: boolean; // Flag para ativar o sistema de TOTS da Temporada
  seasonName?: string; // Nome da temporada (ex: 'Temporada Semestral 2026.1' ou 'Temporada Anual 2026')
  gaSlotsCount: number; // Quantidade de vagas reservadas para os líderes de G/A (padrão: 3)
  totalSlotsCount: number; // Quantidade total de vagas no TOTS (padrão: 7)
  minMatchesRequired?: number; // Mínimo de partidas para elegibilidade (opcional)
}

export interface SeasonTotsCandidate {
  userId: string;
  name: string;
  photo?: string;
  position: string;
  ovr: number;
  goals: number;
  assists: number;
  gaTotal: number;
  totwCount: number;
  mvpCount: number;
  matchesPlayed: number;
  selectionReason: 'top_ga' | 'top_totw';
  selectionRank: number;
}

export interface SeasonTotsSelectionResult {
  gaWinners: SeasonTotsCandidate[]; // Os melhores em G/A (ex: 3 vagas)
  totwWinners: SeasonTotsCandidate[]; // Os melhores em TOTW (ex: 4 vagas restantes)
  allSelected: SeasonTotsCandidate[]; // Os 7 selecionados finais ordenados
  isReady: boolean;
  totalCandidatesEvaluated: number;
  calculatedAt: number;
}

export interface CustomGroupAward {
  id: string;
  name: string; // ex: "Craque do Mês", "Artilheiro de Ouro", "Paredão da Rodada"
  emoji: string; // ex: "🏆", "👑", "🧤", "🎯", "🔥", "💎", "⚡", "🎩", "⚽"
  description?: string;
  recipients: Record<string, number>; // userId -> quantidade atribuída
  createdAt: number;
}

export interface ChemLink {
  id: string;
  from: string;
  to: string;
  type: 'green' | 'yellow' | 'red';
}

export interface CustomRole {
  id: string;
  name: string;
  color: string;
  description?: string;
  permissions: string[] | Record<string, boolean>;
  assignedUserIds?: string[];
}

export interface SiteThemeSettings {
  primaryHue?: string;
  accentColor?: string;
  primaryBg?: string;
  cardBg?: string;
  startColor?: string;
  endColor?: string;
  updatedAt?: number;
  enabledModules?: {
    totw?: boolean;
    hallOfFame?: boolean;
    smartDraft?: boolean;
    chat?: boolean;
    ratings?: boolean;
  };
}

export interface AdminCouncilChair {
  userId: string;
  userName: string;
  photo?: string;
  joinedAt: number;
}

export interface AdminCouncilReviewerData {
  finished?: boolean;
  finishedAt?: number;
  judgments: Record<
    string,
    {
      attrs?: Partial<OutfieldAttributes>;
      gkAttrs?: Partial<GoalkeeperAttributes>;
      modified?: boolean;
    }
  >;
}

export interface AdminCouncilSession {
  id: string;
  status: 'lobby' | 'discussing' | 'completed';
  seats: {
    chair1?: AdminCouncilChair | null;
    chair2?: AdminCouncilChair | null;
    chair3?: AdminCouncilChair | null;
  };
  reviews?: Record<string, AdminCouncilReviewerData>;
  startedAt?: number;
  completedAt?: number;
  lastOutcomeSummary?: string;
}

export interface TacticalSlot {
  id: string;
  pos: PitchPosition;
  x: number; // percentage 0-100
  y: number; // percentage 0-100
}

export interface GroupLineup {
  formation: string;
  slots: Record<string, string>; // slotId -> userId
  updatedAt?: number;
}

export interface MatchEvent {
  userId: string;
  type: 'goal' | 'assist';
  team: 'A' | 'B';
}

export interface PlayerMatchEvaluation {
  dribbleStars: number; // 1 to 5
  defenseStars: number; // 1 to 5
  applied?: boolean;
}

export interface MatchMvpVote {
  voterId: string;
  top1: string; // 1º colocado (5 pontos)
  top2: string; // 2º colocado (3 pontos)
  top3: string; // 3º colocado (1 ponto)
  surprise?: string; // userId eleito como A Surpresa do Jogo, ou 'none'
  votedAt: number;
  hasRevoted?: boolean; // Se o usuário já utilizou a chance única (1x) de refazer o voto
  revotedAt?: number;
}

export interface MatchMvpTieBreakDecision {
  decidedBy: string;
  decidedByName: string;
  decidedAt: number;
  locked: boolean;
  orderedWinnerIds: string[]; // [1st, 2nd, 3rd]
  notes?: string;
}

export interface MatchRecord {
  id: string;
  groupId: string;
  date: string;
  time: string;
  teamAName: string;
  teamBName: string;
  teamA: string[];
  teamB: string[];
  bench: string[];
  benchA?: string[];
  benchB?: string[];
  scoreA: number;
  scoreB: number;
  events: MatchEvent[];
  evaluations?: Record<string, PlayerMatchEvaluation>;
  isEvaluated?: boolean;
  evaluatedAt?: number;
  evaluatorId?: string;
  mvpVotes?: Record<string, MatchMvpVote>; // voterId -> MatchMvpVote
  totwWinners?: string[]; // userIds dos mais votados que ganharam TOTW
  totwAwardedAt?: number;
  totwRound?: number; // Rodada do TOTW correspondente a esta partida
  matchNumber?: number; // Número sequencial da partida (1, 2, 3...)
  cycleWeek?: number; // Semana dentro do ciclo TOTS de 4 jogos (1, 2, 3 ou 4)
  surpriseWinner?: string; // userId eleito A Surpresa do Jogo, ou 'none'
  mvpWinner?: string; // userId eleito MVP do jogo
  mvpRewardedUserId?: string; // userId premiado como MVP
  surpriseVotes?: Record<string, number>; // contagem de votos da surpresa (userId ou 'none')
  surpriseAwardedAt?: number;
  surpriseRewardedUserId?: string;
  mvpVotingExpiresAt?: number;
  mvpVotingClosed?: boolean; // Se a votação do pós-jogo (Melhores da Partida e Revelação) foi encerrada
  mvpVotingClosedAt?: number;
  mvpFinalized?: boolean; // Se os prêmios (pontos e cartas) já foram computados e entregues
  mvpFinalizedAt?: number;
  motmWinners?: string[]; // userIds dos 3 melhores da partida (1º, 2º e 3º colocados)
  mvpRewardedUserIds?: string[];
  tieBreakDecision?: MatchMvpTieBreakDecision;
  isImprovised?: boolean; // Partida improvisada (sem votação de MVP nem TOTW)
  matchType?: 'official' | 'improvised';
  revotedVoterIds?: string[];
  gameMode?: 'futsal' | 'fut7' | 'campo'; // Modalidade da partida
  formationA?: string;
  formationB?: string;
  attackTacticA?: string;
  defenseTacticA?: string;
  attackTacticB?: string;
  defenseTacticB?: string;
  createdAt: number;
}

export interface ChatMessage {
  id: string;
  groupId: string;
  userId: string;
  userName: string;
  text: string;
  ts: number;
}

export interface PlayerRating {
  targetUserId: string;
  ratings: Record<string, OutfieldAttributes>; // reviewerUserId -> scores
  updatedAt?: number;
}

export interface PlayerStats {
  goals: number;
  assists: number;
  matches: number;
  matchesPlayed?: number;
  mvpCount?: number;
  totwCount?: number;
  totsCount?: number;
  surpriseCount?: number;
}

export type AuditActionType =
  | 'edit_card'
  | 'edit_match_stats'
  | 'create_match'
  | 'delete_match'
  | 'eval_match'
  | 'promote_moderator'
  | 'demote_moderator'
  | 'remove_member'
  | 'add_guest'
  | 'delete_guest'
  | 'clear_rsvps'
  | 'group_settings';

export interface AuditLogEntry {
  id: string;
  groupId: string;
  actorId: string;
  actorName: string;
  actorRole: 'Criador' | 'Moderador';
  actionType: AuditActionType;
  actionTitle: string;
  entityType: 'racha' | 'jogador' | 'carta' | 'time' | 'grupo' | 'permissao';
  entityId?: string;
  entityName?: string;
  details?: string;
  diffBefore?: string;
  diffAfter?: string;
  timestamp: number;
  expiresAt: number; // timestamp + 72h
}

export const POSITIONS: PitchPosition[] = ['GOL', 'DEF', 'LAT', 'VOL', 'MEI', 'ATA'];

export const NATIONS: [string, string][] = [
  ['br', 'Brasil'],
  ['ar', 'Argentina'],
  ['pt', 'Portugal'],
  ['es', 'Espanha'],
  ['it', 'Itália'],
  ['fr', 'França'],
  ['de', 'Alemanha'],
  ['uy', 'Uruguai'],
  ['gb-eng', 'Inglaterra'],
  ['nl', 'Holanda'],
  ['be', 'Bélgica'],
  ['hr', 'Croácia'],
  ['us', 'Estados Unidos'],
  ['mx', 'México'],
  ['co', 'Colômbia'],
  ['cl', 'Chile'],
  ['py', 'Paraguai'],
  ['pe', 'Peru'],
  ['ec', 'Equador'],
  ['bo', 'Bolívia'],
  ['ve', 'Venezuela'],
  ['jp', 'Japão'],
  ['kr', 'Coreia do Sul'],
  ['ma', 'Marrocos'],
  ['sn', 'Senegal'],
  ['ng', 'Nigéria'],
  ['gh', 'Gana'],
  ['ca', 'Canadá'],
  ['pl', 'Polônia'],
  ['rs', 'Sérvia']
];

const conSubsList: [string, string][] = [
  ['agi', 'Agilidade'],
  ['bal', 'Equilíbrio'],
  ['rea', 'Reação'],
  ['bc', 'Controle de Bola'],
  ['con', 'Condução'],
  ['cmp', 'Compostura']
];

export const OUTFIELD_SUBS: Record<string, [string, string][]> = {
  PAC: [
    ['acc', 'Aceleração'],
    ['spr', 'Velocidade de Sprint']
  ],
  SHO: [
    ['atp', 'Posicionamento de Ataque'],
    ['fin', 'Finalização'],
    ['pow', 'Poder de Chute'],
    ['lon', 'Chutes de Longe'],
    ['vol', 'Voleios'],
    ['pen', 'Pênaltis']
  ],
  PAS: [
    ['vis', 'Visão'],
    ['cro', 'Cruzamento'],
    ['fka', 'Precisão de Falta'],
    ['sp', 'Passe Curto'],
    ['lp', 'Passe Longo'],
    ['cur', 'Curva']
  ],
  CON: conSubsList,
  DRI: conSubsList,
  DEF: [
    ['int', 'Interceptação'],
    ['hea', 'Cabeceio'],
    ['dawr', 'Consciência Defensiva'],
    ['stkl', 'Carrinho em Pé'],
    ['sltk', 'Carrinho Deslizante']
  ],
  PHY: [
    ['jum', 'Impulsão'],
    ['sta', 'Resistência'],
    ['str', 'Força'],
    ['agg', 'Agressividade']
  ]
};

export const GK_SUBS: Record<keyof GoalkeeperAttributes, [string, string][]> = {
  DIV: [
    ['div1', 'Elasticidade'],
    ['div2', 'Reflexo de Mergulho']
  ],
  HAN: [
    ['han1', 'Agarrar a Bola'],
    ['han2', 'Segurança nas Mãos']
  ],
  KIC: [
    ['kic1', 'Saída de Bola'],
    ['kic2', 'Alcance do Chute']
  ],
  REF: [
    ['ref1', 'Reflexos'],
    ['ref2', 'Reação ao Chute']
  ],
  POS: [
    ['pos1', 'Posicionamento'],
    ['pos2', 'Leitura de Jogo']
  ],
  SPE: [
    ['spe1', 'Velocidade de Saída'],
    ['spe2', 'Agilidade sob as Traves']
  ]
};

export const CAT_LABELS: Record<string, string> = {
  PAC: 'RIT',
  SHO: 'SHO',
  PAS: 'PAS',
  CON: 'CON',
  DRI: 'CON',
  DEF: 'DEF',
  PHY: 'FÍS',
  DIV: 'ELA',
  HAN: 'AGA',
  KIC: 'CHU',
  REF: 'REF',
  POS: 'POS'
};

export const CAT_FULL_NAMES: Record<string, string> = {
  PAC: 'Ritmo',
  SHO: 'Finalização',
  PAS: 'Passe',
  CON: 'Condução',
  DRI: 'Condução',
  DEF: 'Defesa',
  PHY: 'Físico',
  DIV: 'Elasticidade',
  HAN: 'Agarrar',
  KIC: 'Chute',
  REF: 'Reflexos',
  POS: 'Posicionamento'
};

export const POS_WEIGHTS: Record<string, Partial<Record<keyof OutfieldAttributes, number>>> = {
  ATA: { PAC: 0.22, SHO: 0.32, PAS: 0.14, CON: 0.20, DEF: 0.04, PHY: 0.08 },
  MEI: { PAC: 0.14, SHO: 0.16, PAS: 0.30, CON: 0.26, DEF: 0.08, PHY: 0.06 },
  VOL: { PAC: 0.12, SHO: 0.08, PAS: 0.22, CON: 0.18, DEF: 0.28, PHY: 0.12 },
  LAT: { PAC: 0.24, SHO: 0.06, PAS: 0.20, CON: 0.18, DEF: 0.24, PHY: 0.08 },
  DEF: { PAC: 0.12, SHO: 0.03, PAS: 0.10, CON: 0.08, DEF: 0.44, PHY: 0.23 },
  ZAG: { PAC: 0.12, SHO: 0.03, PAS: 0.10, CON: 0.08, DEF: 0.44, PHY: 0.23 },
  GOL: {}
};

export const FORMATIONS: Record<string, { p: PitchPosition; n: number }[]> = {
  '1-2-2-2': [{ p: 'DEF', n: 2 }, { p: 'MEI', n: 2 }, { p: 'ATA', n: 2 }],
  '1-2-3-1': [{ p: 'DEF', n: 2 }, { p: 'MEI', n: 3 }, { p: 'ATA', n: 1 }],
  '1-3-2-1': [{ p: 'DEF', n: 3 }, { p: 'MEI', n: 2 }, { p: 'ATA', n: 1 }],
  '1-1-4-1': [{ p: 'DEF', n: 1 }, { p: 'MEI', n: 4 }, { p: 'ATA', n: 1 }],
  '1-4-1-1': [{ p: 'DEF', n: 4 }, { p: 'MEI', n: 1 }, { p: 'ATA', n: 1 }],
  '1-1-3-2': [{ p: 'DEF', n: 1 }, { p: 'MEI', n: 3 }, { p: 'ATA', n: 2 }]
};

export const CLUB_LOGO_DEFAULT = "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAzMDAgMzAwIiB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIj4KICA8ZGVmcz4KICAgIDwhLS0gVG9wIEFyYyBmb3IgRlVUU0FCQUTDg08gLS0+CiAgICA8cGF0aCBpZD0idG9wQXJjIiBkPSJNIDQwLDE1MCBBIDExMCwxMTAgMCAwLDEgMjYwLDE1MCIgZmlsbD0ibm9uZSIgLz4KICAgIDwhLS0gQm90dG9tIEFyYyBmb3IgRlVURUJPTCBDTFVCRSAtLT4KICAgIDxwYXRoIGlkPSJib3R0b21BcmMiIGQ9Ik0gNDYsMTUwIEEgMTA0LDEwNCAwIDAsMCAyNTQsMTUwIiBmaWxsPSJub25lIiAvPgoKICAgIDwhLS0gQ2VudGVyIE1hc2sgZm9yIFN0cmlwZXMgLS0+CiAgICA8Y2xpcFBhdGggaWQ9ImNlbnRlclN0cmlwZUNsaXAiPgogICAgICA8Y2lyY2xlIGN4PSIxNTAiIGN5PSIxNTAiIHI9IjcwIiAvPgogICAgPC9jbGlwUGF0aD4KICAgIAogICAgPCEtLSBPdXRlciBCYWRnZSBDbGlwIChTdHJpY3RseSBDaXJjbGUsIE5vIEJhY2tncm91bmQpIC0tPgogICAgPGNsaXBQYXRoIGlkPSJiYWRnZUNpcmNsZUNsaXAiPgogICAgICA8Y2lyY2xlIGN4PSIxNTAiIGN5PSIxNTAiIHI9IjE0NSIgLz4KICAgIDwvY2xpcFBhdGg+CgogICAgPCEtLSBEcm9wIFNoYWRvdyBGaWx0ZXIgZm9yIE1vbm9ncmFtIC0tPgogICAgPGZpbHRlciBpZD0ic2hhZG93IiB4PSItMTAlIiB5PSItMTAlIiB3aWR0aD0iMTIwJSIgaGVpZ2h0PSIxMjAlIj4KICAgICAgPGZlRHJvcFNoYWRvdyBkeD0iMCIgZHk9IjIiIHN0ZERldmlhdGlvbj0iMiIgZmxvb2QtY29sb3I9IiMwMDAwMDAiIGZsb29kLW9wYWNpdHk9IjAuNiIvPgogICAgPC9maWx0ZXI+CiAgPC9kZWZzPgoKICA8ZyBjbGlwLXBhdGg9InVybCgjYmFkZ2VDaXJjbGVDbGlwKSI+CiAgICA8IS0tIE91dGVyIERlZXAgTWFyb29uIFJpbSAtLT4KICAgIDxjaXJjbGUgY3g9IjE1MCIgY3k9IjE1MCIgcj0iMTQ1IiBmaWxsPSIjNjAxODI0IiBzdHJva2U9IiM0ODEyMWEiIHN0cm9rZS13aWR0aD0iMiIgLz4KICAgIAogICAgPCEtLSBPdXRlciBTa3kgQmx1ZSBSaW5nIC0tPgogICAgPGNpcmNsZSBjeD0iMTUwIiBjeT0iMTUwIiByPSIxMzciIGZpbGw9Im5vbmUiIHN0cm9rZT0iIzVkYTlkYyIgc3Ryb2tlLXdpZHRoPSI0IiAvPgogICAgCiAgICA8IS0tIE1haW4gRGFyayBOYXZ5IElubmVyIEZpZWxkIC0tPgogICAgPGNpcmNsZSBjeD0iMTUwIiBjeT0iMTUwIiByPSIxMzMiIGZpbGw9IiMwYzEwMTciIC8+CgogICAgPCEtLSBJbm5lciBHb2xkIFJpbmcgLS0+CiAgICA8Y2lyY2xlIGN4PSIxNTAiIGN5PSIxNTAiIHI9IjgyIiBmaWxsPSJub25lIiBzdHJva2U9IiNkNWIwNjAiIHN0cm9rZS13aWR0aD0iMy41IiAvPgoKICAgIDwhLS0gQ2VudGVyIFN0cmlwZWQgRGlzYyAtLT4KICAgIDxnIGNsaXAtcGF0aD0idXJsKCNjZW50ZXJTdHJpcGVDbGlwKSI+CiAgICAgIDxyZWN0IHg9IjgwIiB5PSI4MCIgd2lkdGg9IjE0MCIgaGVpZ2h0PSIxNDAiIGZpbGw9IiMwYzEwMTciIC8+CiAgICAgIDwhLS0gVmVydGljYWwgU3RyaXBlcyAtLT4KICAgICAgPHJlY3QgeD0iMTAyIiB5PSI4MCIgd2lkdGg9IjE4IiBoZWlnaHQ9IjE0MCIgZmlsbD0iIzVkYTlkYyIgb3BhY2l0eT0iMC45IiAvPgogICAgICA8cmVjdCB4PSIxMjAiIHk9IjgwIiB3aWR0aD0iMjIiIGhlaWdodD0iMTQwIiBmaWxsPSIjNjAxODI0IiAvPgogICAgICA8cmVjdCB4PSIxNDIiIHk9IjgwIiB3aWR0aD0iMTYiIGhlaWdodD0iMTQwIiBmaWxsPSIjNGQxMzFkIiAvPgogICAgICA8cmVjdCB4PSIxNTgiIHk9IjgwIiB3aWR0aD0iMjIiIGhlaWdodD0iMTQwIiBmaWxsPSIjNjAxODI0IiAvPgogICAgICA8cmVjdCB4PSIxODAiIHk9IjgwIiB3aWR0aD0iMTgiIGhlaWdodD0iMTQwIiBmaWxsPSIjNWRhOWRjIiBvcGFjaXR5PSIwLjkiIC8+CiAgICAgIDwhLS0gU3VidGxlIENlbnRlciBWaWduZXR0ZSAtLT4KICAgIDwvZz4KCiAgICA8IS0tIFRvcCBUZXh0OiBGVVRTQUJBRMODTyAtLT4KICAgIDx0ZXh0IGZvbnQtZmFtaWx5PSInQXJpYWwgQmxhY2snLCAnSW1wYWN0Jywgc2Fucy1zZXJpZiIgZm9udC13ZWlnaHQ9IjkwMCIgZm9udC1zaXplPSIyOCIgZmlsbD0iI2Y4ZmFmYyIgbGV0dGVyLXNwYWNpbmc9IjQiPgogICAgICA8dGV4dFBhdGggaHJlZj0iI3RvcEFyYyIgc3RhcnRPZmZzZXQ9IjUwJSIgdGV4dC1hbmNob3I9Im1pZGRsZSI+CiAgICAgICAgRlVUU0FCQUTDg08KICAgICAgPC90ZXh0UGF0aD4KICAgIDwvdGV4dD4KCiAgICA8IS0tIExlZnQgWWVhcjogMjAgLS0+CiAgICA8ZyB0cmFuc2Zvcm09InRyYW5zbGF0ZSgwLCAwKSI+CiAgICAgIDxsaW5lIHgxPSI0MiIgeTE9IjEzNCIgeDI9IjY4IiB5Mj0iMTM0IiBzdHJva2U9IiNkNWIwNjAiIHN0cm9rZS13aWR0aD0iMi41IiBzdHJva2UtbGluZWNhcD0icm91bmQiIC8+CiAgICAgIDx0ZXh0IHg9IjU1IiB5PSIxNTciIGZvbnQtZmFtaWx5PSInQXJpYWwgQmxhY2snLCBzYW5zLXNlcmlmIiBmb250LXNpemU9IjIwIiBmb250LXdlaWdodD0iOTAwIiBmaWxsPSIjNWRhOWRjIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIj4yMDwvdGV4dD4KICAgICAgPGxpbmUgeDE9IjQyIiB5MT0iMTY4IiB4Mj0iNjgiIHkyPSIxNjgiIHN0cm9rZT0iI2Q1YjA2MCIgc3Ryb2tlLXdpZHRoPSIyLjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgLz4KICAgIDwvZz4KCiAgICA8IS0tIFJpZ2h0IFllYXI6IDIyIC0tPgogICAgPGcgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoMCwgMCkiPgogICAgICA8bGluZSB4MT0iMjMyIiB5MT0iMTM0IiB4Mj0iMjU4IiB5Mj0iMTM0IiBzdHJva2U9IiNkNWIwNjAiIHN0cm9rZS13aWR0aD0iMi41IiBzdHJva2UtbGluZWNhcD0icm91bmQiIC8+CiAgICAgIDx0ZXh0IHg9IjI0NSIgeT0iMTU3IiBmb250LWZhbWlseT0iJ0FyaWFsIEJsYWNrJywgc2Fucy1zZXJpZiIgZm9udC1zaXplPSIyMCIgZm9udC13ZWlnaHQ9IjkwMCIgZmlsbD0iIzVkYTlkYyIgdGV4dC1hbmNob3I9Im1pZGRsZSI+MjI8L3RleHQ+CiAgICAgIDxsaW5lIHgxPSIyMzIiIHkxPSIxNjgiIHgyPSIyNTgiIHkyPSIxNjgiIHN0cm9rZT0iI2Q1YjA2MCIgc3Ryb2tlLXdpZHRoPSIyLjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgLz4KICAgIDwvZz4KCiAgICA8IS0tIEJvdHRvbSBUZXh0OiDimIUgRlVURUJPTCBDTFVCRSDimIUgLS0+CiAgICA8dGV4dCBmb250LWZhbWlseT0iJ0FyaWFsIEJsYWNrJywgc2Fucy1zZXJpZiIgZm9udC13ZWlnaHQ9IjkwMCIgZm9udC1zaXplPSIxNC41IiBmaWxsPSIjZjhmYWZjIiBsZXR0ZXItc3BhY2luZz0iMyI+CiAgICAgIDx0ZXh0UGF0aCBocmVmPSIjYm90dG9tQXJjIiBzdGFydE9mZnNldD0iNTAlIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIj4KICAgICAgICA8dHNwYW4gZmlsbD0iI2Q1YjA2MCI+4piFPC90c3Bhbj4gRlVURUJPTCBDTFVCRSA8dHNwYW4gZmlsbD0iI2Q1YjA2MCI+4piFPC90c3Bhbj4KICAgICAgPC90ZXh0UGF0aD4KICAgIDwvdGV4dD4KCiAgICA8IS0tIENlbnRlciBGUyBJbnRlcmxvY2tpbmcgTW9ub2dyYW0gLS0+CiAgICA8ZyBmaWx0ZXI9InVybCgjc2hhZG93KSI+CiAgICAgIDwhLS0gT3V0ZXIgV2hpdGUgTW9ub2dyYW0gQ2lyY2xlIC0tPgogICAgICA8Y2lyY2xlIGN4PSIxNTAiIGN5PSIxNTAiIHI9IjQ4IiBmaWxsPSJub25lIiBzdHJva2U9IiNmZmZmZmYiIHN0cm9rZS13aWR0aD0iNyIgLz4KICAgICAgCiAgICAgIDwhLS0gRiBMZXR0ZXIgLS0+CiAgICAgIDxwYXRoIGQ9Ik0gMTMyLDEyMCBMIDEzMiwxODAgTSAxMzIsMTIwIEwgMTU1LDEyMCBNIDEzMiwxNDggTCAxNDgsMTQ4IiAKICAgICAgICAgICAgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjZmZmZmZmIiBzdHJva2Utd2lkdGg9IjciIHN0cm9rZS1saW5lY2FwPSJzcXVhcmUiIHN0cm9rZS1saW5lam9pbj0ibWl0ZXIiIC8+CiAgICAgIAogICAgICA8IS0tIFMgTGV0dGVyIChJbnRlcmxvY2tpbmcgR2VvbWV0cnkpIC0tPgogICAgICA8cGF0aCBkPSJNIDE2NiwxMzIgTCAxNTAsMTMyIEMgMTQ0LDEzMiAxNDIsMTM3IDE0MiwxNDMgQyAxNDIsMTU0IDE2OCwxNTAgMTY4LDE2NSBDIDE2OCwxNzIgMTYzLDE3OCAxNTAsMTc4IEwgMTM4LDE3OCIgCiAgICAgICAgICAgIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2ZmZmZmZiIgc3Ryb2tlLXdpZHRoPSI2LjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIgLz4KICAgIDwvZz4KICA8L2c+Cjwvc3ZnPgo=";

export function createDefaultCard(userId: string, photo?: string): PlayerCard {
  return {
    userId,
    position: 'MEI',
    secondaryPosition: '',
    isGK: false,
    nationality: 'br',
    clubLogo: CLUB_LOGO_DEFAULT,
    photo: photo || `https://api.dicebear.com/7.x/thumbs/svg?seed=${encodeURIComponent(userId)}`,
    special: 'none',
    advanced: false,
    attrs: { PAC: 68, SHO: 62, PAS: 66, CON: 67, DEF: 54, PHY: 62 },
    gkAttrs: { DIV: 60, HAN: 60, KIC: 60, REF: 60, POS: 60 },
    sub: {},
    gkSub: {},
    updatedAt: Date.now()
  };
}

export interface BiometryModifiers {
  pacMod: number;
  phyMod: number;
  explanation: string[];
}

export function getBiometryModifiers(height?: number, weight?: number): BiometryModifiers {
  if (!height && !weight) {
    return { pacMod: 0, phyMod: 0, explanation: [] };
  }

  // Baseline standard for football players
  const baseH = 175; // cm
  const baseW = 73;  // kg

  let pacMod = 0;
  let phyMod = 0;
  const explanation: string[] = [];

  if (height && height > 0) {
    const diffH = height - baseH;
    // Every 5 cm difference results in +/- 1 point
    const hPoints = Math.round(diffH / 5);
    const clampedH = Math.max(-4, Math.min(4, hPoints));

    // Taller players gain aerial reach & strength (PHY) but lose sharp acceleration & low center of gravity (PAC)
    phyMod += clampedH;
    pacMod -= clampedH;

    if (clampedH > 0) {
      explanation.push(`Altura (${height}cm): +${clampedH} Físico / -${clampedH} Ritmo`);
    } else if (clampedH < 0) {
      explanation.push(`Altura (${height}cm): +${Math.abs(clampedH)} Ritmo / ${clampedH} Físico`);
    }
  }

  if (weight && weight > 0) {
    const diffW = weight - baseW;
    // Every 5 kg difference results in +/- 1 point
    const wPoints = Math.round(diffW / 5);
    const clampedW = Math.max(-4, Math.min(4, wPoints));

    // Heavier players gain body mass & shielding power (PHY) but lose sprint acceleration (PAC)
    phyMod += clampedW;
    pacMod -= clampedW;

    if (clampedW > 0) {
      explanation.push(`Peso (${weight}kg): +${clampedW} Físico / -${clampedW} Ritmo`);
    } else if (clampedW < 0) {
      explanation.push(`Peso (${weight}kg): +${Math.abs(clampedW)} Ritmo / ${clampedW} Físico`);
    }
  }

  // Clamp total biometry impact between -6 and +6 for balance
  pacMod = Math.max(-6, Math.min(6, pacMod));
  phyMod = Math.max(-6, Math.min(6, phyMod));

  return { pacMod, phyMod, explanation };
}

/**
 * Upgrade logic based on overall player match stats:
 * - Every 4 goals scored = +1 SHO (Finalização)
 * - Every 3 assists given = +1 PAS (Passe)
 */
export function getUpgradesFromStats(_stats?: { goals?: number; assists?: number }): {
  shoBonus: number;
  pasBonus: number;
  nextGoalBonusIn: number;
  nextAssistBonusIn: number;
} {
  // Toda aplicação de atributos é estritamente manual: sem bônus automáticos
  return { shoBonus: 0, pasBonus: 0, nextGoalBonusIn: 0, nextAssistBonusIn: 0 };
}

export function getEffectivePlayerCard(card: PlayerCard, activeRole?: 'GOL' | 'LINHA'): PlayerCard {
  if (!card) {
    return createDefaultCard('unknown');
  }

  // Ensure default attrs and gkAttrs exist to prevent undefined property errors
  const safeAttrs: OutfieldAttributes = {
    PAC: 60,
    SHO: 60,
    PAS: 60,
    CON: 60,
    DEF: 60,
    PHY: 60,
    ...(card.attrs || {})
  };

  const safeGkAttrs: GoalkeeperAttributes = {
    DIV: 60,
    HAN: 60,
    KIC: 60,
    REF: 60,
    POS: 60,
    ...(card.gkAttrs || {})
  };

  const safeCard: PlayerCard = {
    ...card,
    attrs: safeAttrs,
    gkAttrs: safeGkAttrs,
    sub: card.sub || {},
    gkSub: card.gkSub || {}
  };

  const isPrimaryGK = safeCard.position === 'GOL' || safeCard.isGK;

  if (isPrimaryGK) {
    if (activeRole === 'LINHA') {
      const outfieldPos = (safeCard.secondaryPosition && safeCard.secondaryPosition !== 'GOL')
        ? (safeCard.secondaryPosition as PitchPosition)
        : 'MEI';
      return {
        ...safeCard,
        position: outfieldPos,
        isGK: false
      };
    } else {
      return {
        ...safeCard,
        position: 'GOL',
        isGK: true
      };
    }
  }

  if (activeRole === 'GOL') {
    return {
      ...safeCard,
      position: 'GOL',
      isGK: true
    };
  }

  return safeCard;
}

export function calcCategory(
  card: PlayerCard,
  catKey: string,
  stats?: { goals?: number; assists?: number },
  activeRole?: 'GOL' | 'LINHA'
): number {
  if (!card) return 60;
  const effectiveCard = getEffectivePlayerCard(card, activeRole);
  if (!effectiveCard) return 60;

  const isGK = effectiveCard.isGK;
  if (isGK) {
    const gkKey = catKey as keyof GoalkeeperAttributes;
    if (effectiveCard.advanced && GK_SUBS[gkKey]) {
      const keys = GK_SUBS[gkKey].map((s) => s[0]);
      const vals = keys.map((k) => (effectiveCard.gkSub && effectiveCard.gkSub[k] !== undefined ? effectiveCard.gkSub[k] : 60));
      return Math.round(vals.reduce((a, b) => a + b, 0) / (vals.length || 1));
    }
    return (effectiveCard.gkAttrs && effectiveCard.gkAttrs[gkKey] !== undefined ? effectiveCard.gkAttrs[gkKey] : 60) || 60;
  }

  const outKey = catKey === 'DRI' ? 'CON' : (catKey as keyof OutfieldAttributes);
  let baseVal = 60;
  if (effectiveCard.advanced && OUTFIELD_SUBS[outKey]) {
    const keys = OUTFIELD_SUBS[outKey].map((s) => s[0]);
    const vals = keys.map((k) => (effectiveCard.sub && effectiveCard.sub[k] !== undefined ? effectiveCard.sub[k] : 60));
    baseVal = Math.round(vals.reduce((a, b) => a + b, 0) / (vals.length || 1));
  } else {
    const attrs = effectiveCard.attrs || { PAC: 60, SHO: 60, PAS: 60, CON: 60, DEF: 60, PHY: 60 };
    baseVal =
      attrs[outKey] !== undefined
        ? (attrs[outKey] as number)
        : (attrs.CON ?? attrs.DRI ?? 60);
  }

  // Toda aplicação de atributos é estritamente manual:
  // Removidas quaisquer alterações automáticas de atributos por biometria ou estatísticas de gols/assistências
  return Math.max(1, Math.min(99, baseVal));
}

export function calculateOVR(
  card: PlayerCard,
  stats?: { goals?: number; assists?: number },
  activeRole?: 'GOL' | 'LINHA'
): number {
  if (!card) return 60;
  const effectiveCard = getEffectivePlayerCard(card, activeRole);
  if (!effectiveCard) return 60;

  if (effectiveCard.isGK) {
    const cats: (keyof GoalkeeperAttributes)[] = ['DIV', 'HAN', 'KIC', 'REF', 'POS'];
    const vals = cats.map((c) => calcCategory(effectiveCard, c));
    return Math.round(vals.reduce((a, b) => a + b, 0) / (vals.length || 1));
  }

  const effectivePos = (effectiveCard.position as string) === 'ZAG' ? 'DEF' : (effectiveCard.position || 'MEI');
  const defaultWeights = { PAC: 1 / 6, SHO: 1 / 6, PAS: 1 / 6, CON: 1 / 6, DEF: 1 / 6, PHY: 1 / 6 };
  const w = POS_WEIGHTS[effectivePos] || POS_WEIGHTS.MEI || defaultWeights;
  const cats: (keyof OutfieldAttributes)[] = ['PAC', 'SHO', 'PAS', 'CON', 'DEF', 'PHY'];
  let sum = 0;
  cats.forEach((c) => {
    const weight = (w && w[c] !== undefined) ? w[c]! : (1 / 6);
    sum += calcCategory(effectiveCard, c, stats) * weight;
  });
  return Math.round(sum);
}

export function getCardTier(
  card: PlayerCard,
  stats?: { goals?: number; assists?: number },
  activeRole?: 'GOL' | 'LINHA'
): 'bronze' | 'silver' | 'gold' | 'elite' | 'icon' | 'totw' | 'evento' | 'tots' | 'totm' | 'surprise' | 'motm' {
  if (!card) return 'bronze';
  const effectiveCard = getEffectivePlayerCard(card, activeRole);
  if (!effectiveCard) return 'bronze';

  if (effectiveCard.special && effectiveCard.special !== 'none') {
    // Cartas TOTS foram desativadas: retorna para o tier normal por OVR
    if (effectiveCard.special === 'tots') {
      // Desativada
    } else if (effectiveCard.special === 'totm') {
      // Cartas TOTM permanecem ativas até o fim do próximo ciclo de 4 partidas ou revogação administrativa
      return 'totm';
    } else if (effectiveCard.special === 'totw' && effectiveCard.totwExpiresAt && Date.now() > effectiveCard.totwExpiresAt) {
      // Expirou TOTW
    } else if (effectiveCard.special === 'surprise' && effectiveCard.surpriseExpiresAt && Date.now() > effectiveCard.surpriseExpiresAt) {
      // Expirou Carta da Surpresa
    } else if (effectiveCard.special === 'motm' && effectiveCard.motmExpiresAt && Date.now() > effectiveCard.motmExpiresAt) {
      // Expirou Melhores da Partida
    } else {
      return effectiveCard.special;
    }
  }
  const ovr = calculateOVR(effectiveCard, stats);
  if (ovr >= 85) return 'elite';
  if (ovr >= 75) return 'gold';
  if (ovr >= 65) return 'silver';
  return 'bronze';
}

export function generateGroupCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

// ==========================================
// AMISTOSOS (JOGOS CONTRA TIMES DE FORA)
// ==========================================

export interface FriendlyMatchPlayer {
  userId: string;
  name: string;
  nickname?: string;
  avatarUrl?: string;
  isStarter: boolean; // Titular (true) ou Reserva (false)
  position: 'GOL' | 'DEF' | 'MEI' | 'ATA';
}

export interface FriendlyMatchGoal {
  id: string;
  scorerUserId: string; // Autor do gol (do nosso elenco) ou 'own_goal' para gol contra a favor
  scorerName: string;
  assistUserId?: string; // Autor da assistência (opcional)
  assistName?: string;
  isOwnGoal?: boolean; // Se foi gol contra adversário a nosso favor
  minute?: string; // Minuto aproximado (opcional)
}

export interface FriendlyMatchRecord {
  id: string;
  groupId: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:MM
  location?: string; // Estádio / Campo / Arena
  opponentName: string; // Nome do time adversário
  opponentLogoUrl?: string; // Logo/escudo do adversário
  ourScore: number; // Gols do nosso time
  opponentScore: number; // Gols do time adversário
  status: 'scheduled' | 'completed' | 'cancelled';
  lineup: FriendlyMatchPlayer[]; // Jogadores convocados/escalados
  goals: FriendlyMatchGoal[]; // Gols registrados do nosso time
  notes?: string; // Observações gerais
  createdBy: string;
  createdByName?: string;
  createdAt: number;
  updatedAt?: number;
}

