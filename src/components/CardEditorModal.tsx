import React, { useState, useRef, useEffect } from 'react';
import {
  PlayerCard,
  UserProfile,
  PlayerStats,
  PitchPosition,
  POSITIONS,
  NATIONS,
  OUTFIELD_SUBS,
  GK_SUBS,
  CAT_FULL_NAMES,
  CardSpecialTier,
  calcCategory,
  calculateOVR,
  getEffectivePlayerCard,
  getBiometryModifiers,
  CLUB_LOGO_DEFAULT,
  PLAYSTYLES_LIST,
  PLAYSTYLE_CATEGORIES,
  CardPlayStyle,
  getPlayStyleById
} from '../types';
import { FIFAcard } from './FIFAcard';
import { AmbulanceIcon } from './AmbulanceIcon';
import { PlayStyleBadge, PlayStyleIconSvg } from './PlayStyleBadge';
import { compressImage, sanitizeImageField } from '../lib/imageCompressor';
import { ImageAdjustModal } from './ImageAdjustModal';
import {
  X,
  Upload,
  Paintbrush,
  Shield,
  Sparkles,
  Check,
  Trash2,
  Loader2,
  RotateCcw,
  Lock,
  ShieldCheck,
  Palette,
  AlertCircle,
  Zap,
  Search,
  Flame,
  Award,
  ChevronDown,
  ChevronUp,
  Crop
} from 'lucide-react';

interface CardEditorModalProps {
  userId: string;
  initialCard: PlayerCard;
  userProfile?: UserProfile | null;
  stats?: PlayerStats;
  isAdmin: boolean;
  isOwnCard?: boolean;
  isCreation?: boolean;
  onClose: () => void;
  onSave: (updatedCard: Partial<PlayerCard>) => Promise<void>;
}

const EVENT_COLOR_PRESETS = [
  { name: 'Futsabadão Rubro', primary: '#8b2942', secondary: '#1c0710' },
  { name: 'Galáctico Roxo', primary: '#6b21a8', secondary: '#0f172a' },
  { name: 'Esmeralda', primary: '#059669', secondary: '#022c22' },
  { name: 'Fogo Âmbar', primary: '#ea580c', secondary: '#18181b' },
  { name: 'Rosa Cyber', primary: '#db2777', secondary: '#111827' },
  { name: 'Ouro Real', primary: '#d97706', secondary: '#1c1917' },
  { name: 'Azul Elétrico', primary: '#0284c7', secondary: '#082f49' }
];

export const CardEditorModal: React.FC<CardEditorModalProps> = ({
  userId,
  initialCard,
  userProfile,
  stats,
  isAdmin,
  isOwnCard = true,
  isCreation = false,
  onClose,
  onSave
}) => {
  const [card, setCard] = useState<PlayerCard>(() => ({
    ...initialCard,
    attrs: {
      PAC: 60,
      SHO: 60,
      PAS: 60,
      CON: 60,
      DEF: 60,
      PHY: 60,
      ...(initialCard?.attrs || {})
    },
    gkAttrs: {
      DIV: 60,
      HAN: 60,
      KIC: 60,
      REF: 60,
      POS: 60,
      ...(initialCard?.gkAttrs || {})
    },
    sub: initialCard?.sub || {},
    gkSub: initialCard?.gkSub || {},
    eventPrimaryColor: initialCard?.eventPrimaryColor || '#8b2942',
    eventSecondaryColor: initialCard?.eventSecondaryColor || '#1c0710'
  }));
  const [activePhotoTab, setActivePhotoTab] = useState<'upload' | 'paint'>('upload');
  const [saving, setSaving] = useState(false);
  const [processingImage, setProcessingImage] = useState(false);
  const [playstyleCategoryFilter, setPlaystyleCategoryFilter] = useState<string>('all');
  const [playstyleSearch, setPlaystyleSearch] = useState<string>('');
  const [showSecondaryStats, setShowSecondaryStats] = useState(false);
  const [previewRole, setPreviewRole] = useState<'GOL' | 'LINHA' | null>(null);

  // Image Crop & Proximity Adjustment Modal State
  const [rawImageToAdjust, setRawImageToAdjust] = useState<string | null>(null);
  const [showAdjustModal, setShowAdjustModal] = useState<boolean>(false);

  // Permission Logic:
  // - Admin can ALWAYS edit all stats, positions, special tiers, colors, playstyles and photos.
  // - Non-admin during CREATION can define initial stats/position/photo.
  // - Non-admin after creation can ONLY change their OWN photo, club crest, height and weight.
  // - Non-admin CANNOT edit other players' cards.
  const canEditStats = isAdmin || isCreation;
  const canEditAnyField = isAdmin || isOwnCard;

  const handleSetPlayStyleTier = (id: string, tier: 'none' | 'normal' | 'plus') => {
    setCard((prev) => {
      const current = prev.playstyles || [];
      if (tier === 'none') {
        return {
          ...prev,
          playstyles: current.filter((p) => p.id !== id)
        };
      }
      const existingIndex = current.findIndex((p) => p.id === id);
      if (existingIndex >= 0) {
        const updated = [...current];
        updated[existingIndex] = { id, tier };
        return { ...prev, playstyles: updated };
      } else {
        return {
          ...prev,
          playstyles: [...current, { id, tier }]
        };
      }
    });
  };

  // Paint Canvas state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [brushColor, setBrushColor] = useState('#1c1116');

  useEffect(() => {
    if (activePhotoTab === 'paint' && canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
    }
  }, [activePhotoTab]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setProcessingImage(true);
      // Pré-redimensiona via utilitário de imagem para 1024x1024 evitando fotos gigantes e travamentos
      const processed = await compressImage(file, {
        maxWidth: 1024,
        maxHeight: 1024,
        quality: 0.90,
        mimeType: 'image/jpeg'
      });
      setRawImageToAdjust(processed);
      setShowAdjustModal(true);
    } catch (err) {
      console.warn('Erro ao pré-processar imagem:', err);
      const reader = new FileReader();
      reader.onload = (event) => {
        const result = event.target?.result as string;
        if (result) {
          setRawImageToAdjust(result);
          setShowAdjustModal(true);
        }
      };
      reader.readAsDataURL(file);
    } finally {
      setProcessingImage(false);
      e.target.value = '';
    }
  };

  const handleClubLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProcessingImage(true);
    try {
      // Redimensionamento de logo para até 512x512 com alta nitidez (preservando formato)
      const compressed = await compressImage(file, {
        maxWidth: 512,
        maxHeight: 512,
        quality: 0.88,
        mimeType: file.type === 'image/png' ? 'image/png' : 'image/jpeg'
      });
      setCard((prev) => ({ ...prev, clubLogo: compressed }));
    } catch (err) {
      console.error('Error processing club logo:', err);
    } finally {
      setProcessingImage(false);
    }
  };

  // Canvas drawing functions
  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    setIsDrawing(true);
    draw(e);
  };

  const stopDrawing = () => {
    setIsDrawing(false);
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.beginPath();
    }
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing && e.type !== 'mousedown' && e.type !== 'touchstart') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.strokeStyle = brushColor;

    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  };

  const applyCanvasDrawing = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setProcessingImage(true);
    try {
      const dataUrl = canvas.toDataURL('image/png');
      const compressed = await compressImage(dataUrl, {
        maxWidth: 512,
        maxHeight: 512,
        quality: 0.88,
        mimeType: 'image/jpeg'
      });
      setCard((prev) => ({ ...prev, photo: compressed }));
    } catch (err) {
      console.error('Error processing canvas drawing:', err);
    } finally {
      setProcessingImage(false);
    }
  };

  const handleMainAttrChange = (key: string, value: number, isGkAttr?: boolean) => {
    if (!canEditStats) return;
    const targetIsGk = isGkAttr !== undefined ? isGkAttr : card.isGK;
    if (targetIsGk) {
      setCard((prev) => ({
        ...prev,
        gkAttrs: {
          ...(prev.gkAttrs || { DIV: 60, HAN: 60, KIC: 60, REF: 60, POS: 60 }),
          [key]: value
        }
      }));
    } else {
      setCard((prev) => ({
        ...prev,
        attrs: {
          ...(prev.attrs || { PAC: 60, SHO: 60, PAS: 60, CON: 60, DEF: 60, PHY: 60 }),
          [key]: value
        }
      }));
    }
  };

  const handleSubAttrChange = (subKey: string, value: number, isGkSub?: boolean) => {
    if (!canEditStats) return;
    const targetIsGk = isGkSub !== undefined ? isGkSub : card.isGK;
    if (targetIsGk) {
      setCard((prev) => ({
        ...prev,
        gkSub: {
          ...(prev.gkSub || {}),
          [subKey]: value
        }
      }));
    } else {
      setCard((prev) => ({
        ...prev,
        sub: {
          ...(prev.sub || {}),
          [subKey]: value
        }
      }));
    }
  };

  const handleSave = async () => {
    if (!isAdmin && !isOwnCard) {
      onClose();
      return;
    }

    setSaving(true);
    try {
      const cleanPhoto = await sanitizeImageField(card.photo, 280, 280);
      const cleanLogo = await sanitizeImageField(card.clubLogo, 120, 120);

      let finalCardPayload: Partial<PlayerCard> = {};

      if (isAdmin) {
        // Admin updates all attributes, tiers, colors, and visual elements
        const sanitizedSpecial: CardSpecialTier = card.special === 'tots' ? 'none' : (card.special || 'none');
        finalCardPayload = {
          ...card,
          special: sanitizedSpecial,
          statsInitialized: true,
          photo: cleanPhoto || card.photo,
          clubLogo: cleanLogo || card.clubLogo
        };
        if (card.height !== undefined && card.height !== null) {
          finalCardPayload.height = Number(card.height);
        }
        if (card.weight !== undefined && card.weight !== null) {
          finalCardPayload.weight = Number(card.weight);
        }
        if (sanitizedSpecial === 'surprise' && !card.surpriseExpiresAt) {
          finalCardPayload.surpriseAwardedAt = card.surpriseAwardedAt || Date.now();
          finalCardPayload.surpriseExpiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
        }
        if (sanitizedSpecial === 'totm' && !card.totmAwardedAt) {
          finalCardPayload.totmAwardedAt = Date.now();
        }
      } else if (isCreation) {
        // Member creating card for the first time
        finalCardPayload = {
          ...card,
          special: 'none',
          statsInitialized: true,
          photo: cleanPhoto || card.photo,
          clubLogo: cleanLogo || card.clubLogo
        };
        if (card.height !== undefined && card.height !== null) {
          finalCardPayload.height = Number(card.height);
        }
        if (card.weight !== undefined && card.weight !== null) {
          finalCardPayload.weight = Number(card.weight);
        }
      } else if (isOwnCard) {
        // Non-admin editing their own existing card: height, weight, photo, clubLogo
        finalCardPayload = {
          photo: cleanPhoto || card.photo,
          clubLogo: cleanLogo || card.clubLogo
        };
        if (card.height !== undefined && card.height !== null) {
          finalCardPayload.height = Number(card.height);
        }
        if (card.weight !== undefined && card.weight !== null) {
          finalCardPayload.weight = Number(card.weight);
        }
      }

      // Remove any undefined keys to ensure Firestore compatibility
      Object.keys(finalCardPayload).forEach((key) => {
        if ((finalCardPayload as any)[key] === undefined) {
          delete (finalCardPayload as any)[key];
        }
      });

      await onSave(finalCardPayload);
      onClose();
    } catch (err) {
      console.error('Error saving player card:', err);
    } finally {
      setSaving(false);
    }
  };

  const cats = card.isGK
    ? ['DIV', 'HAN', 'KIC', 'REF', 'POS']
    : ['PAC', 'SHO', 'PAS', 'CON', 'DEF', 'PHY'];

  const subsMap = card.isGK ? GK_SUBS : OUTFIELD_SUBS;
  const mainAttrs = card.isGK
    ? (card.gkAttrs || { DIV: 60, HAN: 60, KIC: 60, REF: 60, POS: 60 })
    : (card.attrs || { PAC: 60, SHO: 60, PAS: 60, CON: 60, DEF: 60, PHY: 60 });
  const subVals = card.isGK ? (card.gkSub || {}) : (card.sub || {});

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-4xl max-h-[92vh] flex flex-col bg-gradient-to-br from-[#2a0a16] via-[#1c0812] to-[#0b0710] border border-amber-500/30 rounded-3xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-amber-500/20 bg-black/30">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-400">
              {isAdmin ? <ShieldCheck className="w-5 h-5" /> : <Sparkles className="w-5 h-5" />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-xl font-bold text-amber-300">
                  {isAdmin
                    ? 'Editor de Carta FIFA (Administrador)'
                    : isCreation
                    ? 'Criar Minha Carta FIFA'
                    : isOwnCard
                    ? 'Minha Carta FIFA (Biometria & Foto)'
                    : 'Visualização da Carta de Jogador'}
                </h2>
                {isAdmin ? (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-400 text-stone-950">
                    ADM
                  </span>
                ) : isCreation ? (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-400 text-stone-950">
                    NOVA CARTA
                  </span>
                ) : isOwnCard ? (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    SUA CARTA
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-stone-500/20 text-stone-300 border border-stone-500/30">
                    SOMENTE LEITURA
                  </span>
                )}
              </div>
              <p className="text-xs text-stone-400">
                {isAdmin
                  ? 'Acesso total: personalize fotos, posições, fundamentos, tiers especiais e atributos de jogador'
                  : isCreation
                  ? 'Defina sua foto, posição e atributos iniciais. Após a criação, apenas administradores e moderadores poderão editar os seus status de jogador.'
                  : isOwnCard
                  ? 'Você pode atualizar livremente a sua altura, peso, foto de jogador e escudo do clube.'
                  : 'Visualização da carta do atleta. Cada membro só pode editar a sua própria altura e peso.'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-stone-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-[260px_1fr] gap-8">
          {/* Left Column: Live Card Preview & Photo Controls */}
          <div className="flex flex-col items-center gap-4">
            <div className="sticky top-0 flex flex-col items-center gap-4 w-full">
              <FIFAcard
                card={card}
                user={userProfile}
                stats={stats}
                activeRole={
                  previewRole ||
                  (card.position === 'GOL' || card.isGK ? 'GOL' : 'LINHA')
                }
              />

              {/* Dual Role Preview Buttons for Goalkeepers */}
              {(card.position === 'GOL' || card.isGK) && (
                <div className="w-full flex rounded-xl bg-black/50 p-1 border border-amber-500/30 gap-1">
                  <button
                    type="button"
                    onClick={() => setPreviewRole('GOL')}
                    className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1 ${
                      (previewRole === 'GOL' || (!previewRole && (card.position === 'GOL' || card.isGK)))
                        ? 'bg-amber-400 text-stone-950 shadow-md font-black'
                        : 'text-stone-300 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    🧤 Gol ({calculateOVR(card, stats, 'GOL')})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewRole('LINHA')}
                    className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1 ${
                      previewRole === 'LINHA'
                        ? 'bg-emerald-400 text-stone-950 shadow-md font-black'
                        : 'text-stone-300 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    ⚽ Linha ({calculateOVR(card, stats, 'LINHA')})
                  </button>
                </div>
              )}

              {/* Photo Mode Switcher */}
              <div className="w-full flex rounded-xl bg-black/40 p-1 border border-white/10">
                <button
                  type="button"
                  onClick={() => setActivePhotoTab('upload')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                    activePhotoTab === 'upload'
                      ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 shadow'
                      : 'text-stone-400 hover:text-white'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" /> Foto
                </button>
                <button
                  type="button"
                  onClick={() => setActivePhotoTab('paint')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                    activePhotoTab === 'paint'
                      ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 shadow'
                      : 'text-stone-400 hover:text-white'
                  }`}
                >
                  <Paintbrush className="w-3.5 h-3.5" /> Desenhar
                </button>
              </div>

              {/* Upload Input & Adjustment Options */}
              {activePhotoTab === 'upload' && (
                <div className="w-full flex flex-col gap-2.5">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <label className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-dashed border-amber-400/40 bg-white/5 hover:bg-white/10 text-amber-300 text-xs font-bold cursor-pointer transition-all">
                      <Upload className="w-4 h-4" />
                      <span>{card.photo ? 'Trocar Foto' : 'Escolher Foto do Jogador'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={processingImage}
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                    </label>

                    {card.photo && (
                      <button
                        type="button"
                        onClick={() => {
                          setRawImageToAdjust(card.photo);
                          setShowAdjustModal(true);
                        }}
                        className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-amber-400/40 bg-amber-400/10 hover:bg-amber-400/20 text-amber-300 text-xs font-bold transition-all cursor-pointer shadow-sm"
                        title="Ajustar o enquadramento, zoom e proximidade da foto"
                      >
                        <Crop className="w-4 h-4 text-amber-400" />
                        <span>Ajustar Zoom / Proximidade</span>
                      </button>
                    )}
                  </div>

                  <p className="text-[11px] text-stone-400 text-center">
                    Ao enviar ou ajustar a foto, você pode dar zoom (aproximar/afastar) e arrastar para enquadrar seu rosto com precisão.
                  </p>
                </div>
              )}

              {/* Canvas Painting Tool */}
              {activePhotoTab === 'paint' && (
                <div className="w-full flex flex-col items-center gap-3 p-3 rounded-2xl bg-black/40 border border-white/10">
                  <canvas
                    ref={canvasRef}
                    width={180}
                    height={180}
                    onMouseDown={startDrawing}
                    onMouseUp={stopDrawing}
                    onMouseMove={draw}
                    onMouseLeave={stopDrawing}
                    onTouchStart={startDrawing}
                    onTouchEnd={stopDrawing}
                    onTouchMove={draw}
                    className="rounded-full border-4 border-amber-400 bg-white cursor-crosshair touch-none shadow-md"
                  />
                  <div className="flex gap-2 items-center justify-center flex-wrap">
                    {['#1c1116', '#e2564f', '#d9b24c', '#5cb87a', '#6fa3c9', '#ffffff'].map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setBrushColor(color)}
                        className={`w-6 h-6 rounded-full border-2 transition-transform ${
                          brushColor === color ? 'border-amber-400 scale-125' : 'border-white/30'
                        }`}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                  <div className="flex gap-2 w-full">
                    <button
                      type="button"
                      onClick={clearCanvas}
                      className="flex-1 py-1.5 rounded-lg text-xs font-bold bg-white/10 hover:bg-white/20 text-stone-300 transition-all flex items-center justify-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Limpar
                    </button>
                    <button
                      type="button"
                      disabled={processingImage}
                      onClick={applyCanvasDrawing}
                      className="flex-1 py-1.5 rounded-lg text-xs font-bold bg-amber-400 hover:bg-amber-300 text-stone-950 transition-all flex items-center justify-center gap-1 disabled:opacity-50"
                    >
                      {processingImage ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Check className="w-3.5 h-3.5" />
                      )}
                      Usar
                    </button>
                  </div>
                </div>
              )}

              {/* Club Logo Customization */}
              <div className="w-full">
                <label className="text-[11px] uppercase tracking-wider text-stone-400 font-bold block mb-1.5">
                  Escudo do Time
                </label>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full overflow-hidden border border-amber-400/50 flex-shrink-0 bg-transparent flex items-center justify-center shadow-md">
                    <img
                      src={card.clubLogo || CLUB_LOGO_DEFAULT}
                      alt="Escudo"
                      className="w-full h-full object-cover rounded-full"
                    />
                  </div>
                  <div className="flex-1 flex gap-2">
                    <label className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-stone-300 text-xs font-medium cursor-pointer transition-all">
                      {processingImage ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
                      ) : (
                        <Shield className="w-3.5 h-3.5 text-amber-400" />
                      )}
                      Personalizar
                      <input
                        type="file"
                        accept="image/*"
                        disabled={processingImage}
                        onChange={handleClubLogoUpload}
                        className="hidden"
                      />
                    </label>
                    {card.clubLogo && card.clubLogo !== CLUB_LOGO_DEFAULT && (
                      <button
                        type="button"
                        onClick={() => setCard((prev) => ({ ...prev, clubLogo: CLUB_LOGO_DEFAULT }))}
                        title="Restaurar Escudo Oficial Futsabadão"
                        className="px-3 py-2 rounded-xl border border-amber-400/30 bg-amber-400/10 hover:bg-amber-400/20 text-amber-300 text-xs font-medium transition-all flex items-center gap-1"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Oficial
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Attribute Sliders & Configs */}
          <div className="flex flex-col gap-5">
            {/* Case 1: Non-Admin viewing already created card (LOCKED) */}
            {!canEditStats ? (
              <>
                {/* Prominent Notice */}
                {!isOwnCard ? (
                  <div className="p-4.5 rounded-2xl bg-stone-800/80 border-2 border-stone-600/40 flex items-start gap-3 shadow-lg">
                    <div className="p-2.5 rounded-xl bg-stone-700/50 text-stone-300 shrink-0">
                      <Lock className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-display text-sm font-black text-stone-200 tracking-wide">
                        Visualização da Carta (Somente Leitura)
                      </h4>
                      <p className="text-xs text-stone-400 mt-1.5 leading-relaxed">
                        Você está visualizando a carta de outro jogador. Cada membro pode editar apenas a sua própria altura, peso e foto. Apenas administradores e moderadores podem alterar atributos de outros atletas.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="p-4.5 rounded-2xl bg-amber-500/10 border-2 border-amber-500/40 flex items-start gap-3 shadow-lg">
                    <div className="p-2.5 rounded-xl bg-amber-500/20 text-amber-300 shrink-0">
                      <Lock className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-display text-sm font-black text-amber-300 tracking-wide">
                        Apenas administradores e moderadores podem editar os status de jogador
                      </h4>
                      <p className="text-xs text-stone-300 mt-1.5 leading-relaxed">
                        Sua carta FIFA já está cadastrada no elenco do grupo. Para garantir o balanceamento justo das escalações e o controle de OVR, os atributos de jogo são gerenciados exclusivamente pela moderação.
                      </p>
                      <p className="text-[11px] text-amber-400 mt-2 font-bold flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5" /> Você pode atualizar sua <b>foto de jogador</b>, <b>escudo</b>, <b>altura</b> e <b>peso</b> livremente.
                      </p>
                    </div>
                  </div>
                )}

                {/* Member Editable: Altura & Peso */}
                {(() => {
                  const bio = getBiometryModifiers(card.height, card.weight);
                  return (
                    <div className="p-4 rounded-2xl bg-white/5 border border-amber-400/30 flex flex-col gap-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs uppercase font-bold text-amber-300 flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5" /> Biometria (Altura e Peso)
                        </span>
                        {isOwnCard ? (
                          <span className="text-[10px] text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                            Editável por você
                          </span>
                        ) : (
                          <span className="text-[10px] text-stone-400 font-bold bg-stone-500/10 px-2 py-0.5 rounded-full border border-stone-500/20">
                            Somente leitura
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="text-[11px] uppercase tracking-wider text-stone-300 font-bold block mb-1">
                            Altura (cm)
                          </label>
                          <div className="relative">
                            <input
                              type="number"
                              min="100"
                              max="230"
                              disabled={!isOwnCard}
                              placeholder="Ex: 178"
                              value={card.height || ''}
                              onChange={(e) =>
                                isOwnCard &&
                                setCard((prev) => ({
                                  ...prev,
                                  height: e.target.value ? Math.max(0, parseInt(e.target.value, 10)) : undefined
                                }))
                              }
                              className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-white/5 text-stone-100 text-sm font-bold focus:outline-none focus:border-amber-400 transition-all pr-12 disabled:opacity-60 disabled:cursor-not-allowed"
                            />
                            <span className="absolute right-3 top-2.5 text-xs text-stone-400 font-bold">
                              {card.height ? `${(card.height / 100).toFixed(2).replace('.', ',')} m` : 'cm'}
                            </span>
                          </div>
                        </div>

                        <div>
                          <label className="text-[11px] uppercase tracking-wider text-stone-300 font-bold block mb-1">
                            Peso (kg)
                          </label>
                          <div className="relative">
                            <input
                              type="number"
                              min="30"
                              max="180"
                              disabled={!isOwnCard}
                              placeholder="Ex: 74"
                              value={card.weight || ''}
                              onChange={(e) =>
                                isOwnCard &&
                                setCard((prev) => ({
                                  ...prev,
                                  weight: e.target.value ? Math.max(0, parseInt(e.target.value, 10)) : undefined
                                }))
                              }
                              className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-white/5 text-stone-100 text-sm font-bold focus:outline-none focus:border-amber-400 transition-all pr-12 disabled:opacity-60 disabled:cursor-not-allowed"
                            />
                            <span className="absolute right-3 top-2.5 text-xs text-stone-400 font-bold">
                              kg
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Biometry Influence Feedback */}
                      {!card.isGK && (card.height || card.weight) && (
                        <div className="p-3 rounded-xl bg-amber-400/10 border border-amber-400/20 flex flex-col gap-2">
                          <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
                            <span className="text-stone-300 font-bold flex items-center gap-1">
                              Impacto no Ritmo & Físico:
                            </span>
                            <div className="flex items-center gap-2">
                              <span
                                className={`px-2 py-0.5 rounded-lg text-xs font-black border ${
                                  bio.pacMod > 0
                                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                                    : bio.pacMod < 0
                                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                                    : 'bg-stone-500/20 text-stone-300 border-stone-500/30'
                                }`}
                              >
                                ⚡ Ritmo: {bio.pacMod > 0 ? `+${bio.pacMod}` : bio.pacMod}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-lg text-xs font-black border ${
                                  bio.phyMod > 0
                                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                                    : bio.phyMod < 0
                                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                                    : 'bg-stone-500/20 text-stone-300 border-stone-500/30'
                                }`}
                              >
                                🛡️ Físico: {bio.phyMod > 0 ? `+${bio.phyMod}` : bio.phyMod}
                              </span>
                            </div>
                          </div>
                          <div className="text-[11px] text-stone-400 leading-relaxed">
                            {bio.explanation.length > 0
                              ? bio.explanation.join(' • ')
                              : 'Porte físico balanceado em relação ao padrão médio.'}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Read-Only Position & Nationality Badges */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-stone-400 font-bold block mb-1">
                        Posição
                      </span>
                      <span className="font-display text-base font-bold text-amber-300">
                        {card.position} {card.secondaryPosition ? `(${card.secondaryPosition})` : ''} {card.isGK ? '(Goleiro)' : ''}
                      </span>
                    </div>
                    <Lock className="w-4 h-4 text-stone-500" />
                  </div>

                  <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-stone-400 font-bold block mb-1">
                        Nacionalidade
                      </span>
                      <span className="font-display text-base font-bold text-amber-300">
                        {NATIONS.find(([code]) => code === card.nationality)?.[1] || card.nationality.toUpperCase()}
                      </span>
                    </div>
                    <Lock className="w-4 h-4 text-stone-500" />
                  </div>
                </div>

                {/* Read-Only Category Badges */}
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-xs text-stone-400 uppercase tracking-wider">
                      Fundamentos da Carta
                    </h3>
                    <span className="text-[11px] text-amber-400/80 flex items-center gap-1 font-bold">
                      <Lock className="w-3 h-3" /> Fixo
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {cats.map((catKey) => {
                      const computedVal = calcCategory(card, catKey);
                      return (
                        <div
                          key={catKey}
                          className="p-3.5 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between"
                        >
                          <span className="text-xs font-semibold text-stone-300">
                            {CAT_FULL_NAMES[catKey] || catKey}
                          </span>
                          <span className="font-display text-lg font-black text-amber-400">
                            {computedVal}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Read-Only PlayStyles Section */}
                <div className="flex flex-col gap-3 p-4 rounded-2xl bg-white/5 border border-white/10">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Zap className="w-4 h-4 text-amber-400" />
                      <h3 className="font-display text-xs text-stone-200 uppercase tracking-wider font-bold">
                        Estilos de Jogo (PlayStyles)
                      </h3>
                    </div>
                    <span className="text-[11px] text-amber-400/80 flex items-center gap-1 font-bold">
                      <Lock className="w-3 h-3" /> Gerenciado por ADM
                    </span>
                  </div>

                  {card.playstyles && card.playstyles.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {card.playstyles.map((ps) => {
                        const def = getPlayStyleById(ps.id);
                        if (!def) return null;
                        const isPlus = ps.tier === 'plus';
                        return (
                          <div
                            key={ps.id}
                            className="p-2.5 rounded-xl bg-black/30 border border-white/10 flex items-center gap-3"
                          >
                            <PlayStyleBadge playstyle={ps} size="md" showTooltip={false} />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-display font-bold text-xs text-stone-200 truncate">
                                  {def.name}
                                </span>
                                {isPlus && (
                                  <span className="px-1.5 py-0.2 bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 font-black rounded text-[9px]">
                                    PLUS+
                                  </span>
                                )}
                              </div>
                              <p className="text-[10px] text-stone-400 truncate">{def.description}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-stone-400 py-1 italic">
                      Nenhum Estilo de Jogo ativado nesta carta ainda.
                    </p>
                  )}
                </div>
              </>
            ) : (
              /* Case 2: Editable Stats (Admin OR First-time Card Creation) */
              <>
                {/* Creation Mode Banner */}
                {isCreation && !isAdmin && (
                  <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-3">
                    <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-300 shrink-0">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-display text-sm font-bold text-emerald-300">
                        Criação da sua Carta FIFA
                      </h4>
                      <p className="text-xs text-stone-300 mt-1 leading-relaxed">
                        Escolha sua foto, posição e defina suas notas iniciais. <b>Após criar a carta, apenas administradores e moderadores poderão editar os seus status de jogador</b>.
                      </p>
                    </div>
                  </div>
                )}

                {/* Position & Secondary Position */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-[11px] uppercase tracking-wider text-stone-400 font-bold block mb-1.5">
                      Posição Principal
                    </label>
                    <select
                      value={card.position}
                      onChange={(e) => {
                        const newPos = e.target.value as PitchPosition;
                        setCard((prev) => ({
                          ...prev,
                          position: newPos,
                          isGK: newPos === 'GOL'
                        }));
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-white/5 text-stone-200 text-sm font-semibold focus:outline-none focus:border-amber-400 transition-all"
                    >
                      {POSITIONS.map((p) => (
                        <option key={p} value={p} className="bg-stone-900 text-white">
                          {p === 'GOL'
                            ? 'GOL (Goleiro)'
                            : p === 'DEF'
                            ? 'DEF (Defensor/Zagueiro)'
                            : p === 'LAT'
                            ? 'LAT (Lateral)'
                            : p === 'VOL'
                            ? 'VOL (Volante)'
                            : p === 'MEI'
                            ? 'MEI (Meia)'
                            : 'ATA (Atacante)'}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] uppercase tracking-wider text-stone-400 font-bold block mb-1.5">
                      Posição Secundária {card.position === 'GOL' || card.isGK ? '(Para atuar na linha)' : '(Secundária)'}
                    </label>
                    <select
                      value={card.secondaryPosition || ''}
                      onChange={(e) => setCard((prev) => ({ ...prev, secondaryPosition: e.target.value }))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-white/5 text-stone-200 text-sm font-semibold focus:outline-none focus:border-amber-400 transition-all"
                    >
                      <option value="" className="bg-stone-900 text-white">
                        {card.position === 'GOL' || card.isGK ? 'MEI (Padrão Linha)' : 'Nenhuma'}
                      </option>
                      {POSITIONS.filter((p) => (card.position === 'GOL' || card.isGK ? p !== 'GOL' : true)).map((p) => (
                        <option key={p} value={p} className="bg-stone-900 text-white">
                          {p === 'GOL'
                            ? 'GOL (Goleiro)'
                            : p === 'DEF'
                            ? 'DEF (Defensor/Zagueiro)'
                            : p === 'LAT'
                            ? 'LAT (Lateral)'
                            : p === 'VOL'
                            ? 'VOL (Volante)'
                            : p === 'MEI'
                            ? 'MEI (Meia)'
                            : 'ATA (Atacante)'}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Goalkeeper Status Banner / Toggle */}
                <label className="flex items-center gap-3 p-3.5 rounded-xl bg-white/5 border border-white/10 cursor-pointer hover:bg-white/10 transition-colors">
                  <input
                    type="checkbox"
                    checked={card.isGK || card.position === 'GOL'}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setCard((prev) => ({
                        ...prev,
                        isGK: checked,
                        position: checked ? 'GOL' : prev.position === 'GOL' ? ((prev.secondaryPosition as any) || 'MEI') : prev.position
                      }));
                    }}
                    className="w-5 h-5 rounded text-amber-500 accent-amber-500 focus:ring-0 cursor-pointer"
                  />
                  <div>
                    <span className="text-sm font-bold text-amber-300 block">
                      {card.position === 'GOL' || card.isGK ? '🧤 Goleiro Oficial (Posição Principal)' : '🧤 Atuar como Goleiro'}
                    </span>
                    <span className="text-xs text-stone-400">
                      Goleiros possuem Overalls duplos (no Gol e na Linha) e podem escolher sua função a cada partida.
                    </span>
                  </div>
                </label>

                {/* Dual Overall Preview Summary */}
                {(card.position === 'GOL' || card.isGK) && (
                  <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/15 via-amber-500/10 to-emerald-500/10 border border-amber-500/30 flex items-center justify-between flex-wrap gap-3 shadow-md">
                    <div>
                      <span className="text-[11px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                        ⭐ Dois Overalls Ativos (Goleiro / Linha)
                      </span>
                      <p className="text-xs text-stone-300 mt-0.5">
                        Ao confirmar presença, você escolhe se jogará no Gol ou na Linha com carta e OVR correspondentes.
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <div className="px-3 py-1.5 rounded-xl bg-amber-400/20 border border-amber-400/40 text-center">
                        <span className="text-[9px] uppercase font-bold text-amber-300 block">🧤 OVR Gol</span>
                        <span className="font-display text-base font-black text-amber-400">
                          {calculateOVR(card, stats, 'GOL')}
                        </span>
                      </div>
                      <div className="px-3 py-1.5 rounded-xl bg-emerald-400/20 border border-emerald-400/40 text-center">
                        <span className="text-[9px] uppercase font-bold text-emerald-300 block">
                          ⚽ OVR Linha ({card.secondaryPosition || 'MEI'})
                        </span>
                        <span className="font-display text-base font-black text-emerald-400">
                          {calculateOVR(card, stats, 'LINHA')}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Nationality and Biometry */}
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 flex flex-col gap-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-[11px] uppercase tracking-wider text-stone-400 font-bold block mb-1.5">
                        Nacionalidade
                      </label>
                      <select
                        value={card.nationality}
                        onChange={(e) => setCard((prev) => ({ ...prev, nationality: e.target.value }))}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-white/5 text-stone-200 text-sm font-semibold focus:outline-none focus:border-amber-400 transition-all"
                      >
                        {NATIONS.map(([code, name]) => (
                          <option key={code} value={code} className="bg-stone-900 text-white">
                            {name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-[11px] uppercase tracking-wider text-stone-400 font-bold block mb-1.5">
                        Altura (cm)
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          min="100"
                          max="230"
                          placeholder="Ex: 178"
                          value={card.height || ''}
                          onChange={(e) =>
                            setCard((prev) => ({
                              ...prev,
                              height: e.target.value ? Math.max(0, parseInt(e.target.value, 10)) : undefined
                            }))
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-white/5 text-stone-200 text-sm font-semibold focus:outline-none focus:border-amber-400 transition-all pr-10"
                        />
                        <span className="absolute right-3 top-2.5 text-xs text-stone-400 font-bold">
                          {card.height ? `${(card.height / 100).toFixed(2).replace('.', ',')}m` : 'cm'}
                        </span>
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] uppercase tracking-wider text-stone-400 font-bold block mb-1.5">
                        Peso (kg)
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          min="30"
                          max="180"
                          placeholder="Ex: 74"
                          value={card.weight || ''}
                          onChange={(e) =>
                            setCard((prev) => ({
                              ...prev,
                              weight: e.target.value ? Math.max(0, parseInt(e.target.value, 10)) : undefined
                            }))
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-white/5 text-stone-200 text-sm font-semibold focus:outline-none focus:border-amber-400 transition-all pr-8"
                        />
                        <span className="absolute right-3 top-2.5 text-xs text-stone-400 font-bold">
                          kg
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Admin Biometry Live Impact */}
                  {!card.isGK && (card.height || card.weight) && (() => {
                    const bio = getBiometryModifiers(card.height, card.weight);
                    return (
                      <div className="p-3 rounded-xl bg-amber-400/10 border border-amber-400/20 flex flex-col gap-1.5">
                        <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
                          <span className="text-stone-300 font-bold flex items-center gap-1">
                            ⚡ Efeito Biométrico no Ritmo & Físico:
                          </span>
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded-lg text-xs font-black border ${
                                bio.pacMod > 0
                                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                                  : bio.pacMod < 0
                                  ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                                  : 'bg-stone-500/20 text-stone-300 border-stone-500/30'
                              }`}
                            >
                              ⚡ RIT: {bio.pacMod > 0 ? `+${bio.pacMod}` : bio.pacMod}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-lg text-xs font-black border ${
                                bio.phyMod > 0
                                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                                  : bio.phyMod < 0
                                  ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                                  : 'bg-stone-500/20 text-stone-300 border-stone-500/30'
                              }`}
                            >
                              🛡️ FÍS: {bio.phyMod > 0 ? `+${bio.phyMod}` : bio.phyMod}
                            </span>
                          </div>
                        </div>
                        {bio.explanation.length > 0 && (
                          <div className="text-[11px] text-stone-400">
                            {bio.explanation.join(' • ')}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>

                {/* Advanced Sub-Attributes Toggle */}
                <label className="flex items-center gap-3 p-3.5 rounded-xl bg-white/5 border border-white/10 cursor-pointer hover:bg-white/10 transition-colors">
                  <input
                    type="checkbox"
                    checked={card.advanced}
                    onChange={(e) => setCard((prev) => ({ ...prev, advanced: e.target.checked }))}
                    className="w-5 h-5 rounded text-amber-500 accent-amber-500 focus:ring-0 cursor-pointer"
                  />
                  <div>
                    <span className="text-sm font-bold text-amber-300 block">Opções Avançadas (Subatributos FIFA)</span>
                    <span className="text-xs text-stone-400">
                      Calcular categorias por detalhes como Aceleração, Finalização, Força, etc.
                    </span>
                  </div>
                </label>

                {/* Primary Attribute Sliders */}
                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm text-amber-400 uppercase tracking-wider flex items-center gap-2">
                      {card.isGK || card.position === 'GOL' ? '🧤 Atributos Principais de Goleiro' : '⚽ Atributos Principais de Linha'}
                    </h3>
                    <span className="text-xs font-bold text-stone-400">
                      OVR: {card.isGK || card.position === 'GOL' ? calculateOVR(card, stats, 'GOL') : calculateOVR(card, stats, 'LINHA')}
                    </span>
                  </div>

                  {cats.map((catKey) => {
                    const val = (mainAttrs as any)[catKey] ?? 60;
                    const computedVal = calcCategory(card, catKey);
                    const subFields = (subsMap as any)[catKey] as [string, string][] | undefined;
                    const bio = getBiometryModifiers(card.height, card.weight);
                    const modifier = !card.isGK && catKey === 'PAC' ? bio.pacMod : !card.isGK && catKey === 'PHY' ? bio.phyMod : 0;

                    return (
                      <div
                        key={catKey}
                        className="p-4 rounded-2xl bg-white/5 border border-amber-500/20 flex flex-col gap-3"
                      >
                        <div className="flex justify-between items-center">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-stone-200">
                              {CAT_FULL_NAMES[catKey] || catKey}
                            </span>
                            {modifier !== 0 && (
                              <span
                                className={`text-[10px] font-black px-1.5 py-0.5 rounded ${
                                  modifier > 0 ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                                }`}
                              >
                                {modifier > 0 ? `+${modifier}` : modifier} bio
                              </span>
                            )}
                          </div>
                          <span className="font-display text-base text-amber-400 font-black">{computedVal}</span>
                        </div>

                        {!card.advanced && (
                          <input
                            type="range"
                            min="1"
                            max="99"
                            value={val}
                            onChange={(e) => handleMainAttrChange(catKey, parseInt(e.target.value))}
                            className="w-full accent-amber-400 h-2 bg-stone-800 rounded-lg cursor-pointer"
                          />
                        )}

                        {/* Sub Attributes */}
                        {card.advanced && subFields && (
                          <div className="pt-2 border-t border-white/10 flex flex-col gap-2.5">
                            {subFields.map(([sKey, sLabel]) => {
                              const sVal = (subVals as any)[sKey] ?? val;
                              return (
                                <div key={sKey} className="flex flex-col gap-1">
                                  <div className="flex justify-between text-xs font-semibold text-stone-300">
                                    <span>{sLabel}</span>
                                    <span className="font-display text-amber-400">{sVal}</span>
                                  </div>
                                  <input
                                    type="range"
                                    min="1"
                                    max="99"
                                    value={sVal}
                                    onChange={(e) => handleSubAttrChange(sKey, parseInt(e.target.value))}
                                    className="w-full accent-amber-400 h-1.5 bg-stone-800 rounded-lg cursor-pointer"
                                  />
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Secondary Attributes Expandable Section (Arrow to reveal Outfield stats for GKs or GK stats for Outfielders) */}
                <div className="rounded-2xl border border-white/15 bg-white/5 overflow-hidden transition-all">
                  <button
                    type="button"
                    onClick={() => setShowSecondaryStats(!showSecondaryStats)}
                    className="w-full p-4 flex items-center justify-between text-left hover:bg-white/5 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm ${
                          card.isGK || card.position === 'GOL'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {card.isGK || card.position === 'GOL' ? '⚽' : '🧤'}
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-stone-200 flex items-center gap-2">
                          {card.isGK || card.position === 'GOL'
                            ? `Atributos de Jogador de Linha (${card.secondaryPosition || 'MEI'})`
                            : 'Atributos de Goleiro (Reserva / No Gol)'}
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                              card.isGK || card.position === 'GOL'
                                ? 'bg-emerald-400/20 text-emerald-300 border border-emerald-400/30'
                                : 'bg-amber-400/20 text-amber-300 border border-amber-400/30'
                            }`}
                          >
                            OVR:{' '}
                            {card.isGK || card.position === 'GOL'
                              ? calculateOVR(card, stats, 'LINHA')
                              : calculateOVR(card, stats, 'GOL')}
                          </span>
                        </h4>
                        <p className="text-xs text-stone-400">
                          {card.isGK || card.position === 'GOL'
                            ? 'Clique na seta para alterar os stats para quando jogar na linha'
                            : 'Clique na seta para alterar os stats de goleiro para quando for pro gol'}
                        </p>
                      </div>
                    </div>
                    <ChevronDown
                      className={`w-5 h-5 text-amber-400 transition-transform duration-200 shrink-0 ${
                        showSecondaryStats ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {showSecondaryStats && (
                    <div className="p-4 pt-0 border-t border-white/10 flex flex-col gap-4 mt-3">
                      {(card.isGK || card.position === 'GOL'
                        ? ['PAC', 'SHO', 'PAS', 'CON', 'DEF', 'PHY']
                        : ['DIV', 'HAN', 'KIC', 'REF', 'POS']
                      ).map((catKey) => {
                        const isGkSec = !(card.isGK || card.position === 'GOL');
                        const secAttrs = isGkSec ? card.gkAttrs || {} : card.attrs || {};
                        const secSubs = isGkSec ? GK_SUBS : OUTFIELD_SUBS;
                        const secSubVals = isGkSec ? card.gkSub || {} : card.sub || {};
                        const val = (secAttrs as any)[catKey] ?? 60;
                        const subFields = (secSubs as any)[catKey] as [string, string][] | undefined;
                        const bio = getBiometryModifiers(card.height, card.weight);
                        const modifier = !isGkSec && catKey === 'PAC' ? bio.pacMod : !isGkSec && catKey === 'PHY' ? bio.phyMod : 0;

                        // Calculate display category for secondary stats
                        let computedVal = val;
                        if (card.advanced && subFields) {
                          const subSum = subFields.reduce((acc, [sK]) => acc + ((secSubVals as any)[sK] ?? val), 0);
                          computedVal = Math.round(subSum / subFields.length);
                        }
                        computedVal = Math.max(1, Math.min(99, computedVal + modifier));

                        return (
                          <div
                            key={catKey}
                            className={`p-4 rounded-2xl bg-black/40 border flex flex-col gap-3 ${
                              card.isGK || card.position === 'GOL'
                                ? 'border-emerald-500/30'
                                : 'border-amber-500/30'
                            }`}
                          >
                            <div className="flex justify-between items-center">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-sm text-stone-200">
                                  {CAT_FULL_NAMES[catKey] || catKey}
                                </span>
                                {modifier !== 0 && (
                                  <span
                                    className={`text-[10px] font-black px-1.5 py-0.5 rounded ${
                                      modifier > 0 ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                                    }`}
                                  >
                                    {modifier > 0 ? `+${modifier}` : modifier} bio
                                  </span>
                                )}
                              </div>
                              <span
                                className={`font-display text-base font-black ${
                                  card.isGK || card.position === 'GOL' ? 'text-emerald-400' : 'text-amber-400'
                                }`}
                              >
                                {computedVal}
                              </span>
                            </div>

                            {!card.advanced && (
                              <input
                                type="range"
                                min="1"
                                max="99"
                                value={val}
                                onChange={(e) => handleMainAttrChange(catKey, parseInt(e.target.value), isGkSec)}
                                className={`w-full h-2 bg-stone-800 rounded-lg cursor-pointer ${
                                  card.isGK || card.position === 'GOL' ? 'accent-emerald-400' : 'accent-amber-400'
                                }`}
                              />
                            )}

                            {/* Secondary Sub Attributes */}
                            {card.advanced && subFields && (
                              <div className="pt-2 border-t border-white/10 flex flex-col gap-2.5">
                                {subFields.map(([sKey, sLabel]) => {
                                  const sVal = (secSubVals as any)[sKey] ?? val;
                                  return (
                                    <div key={sKey} className="flex flex-col gap-1">
                                      <div className="flex justify-between text-xs font-semibold text-stone-300">
                                        <span>{sLabel}</span>
                                        <span
                                          className={`font-display ${
                                            card.isGK || card.position === 'GOL' ? 'text-emerald-400' : 'text-amber-400'
                                          }`}
                                        >
                                          {sVal}
                                        </span>
                                      </div>
                                      <input
                                        type="range"
                                        min="1"
                                        max="99"
                                        value={sVal}
                                        onChange={(e) => handleSubAttrChange(sKey, parseInt(e.target.value), isGkSec)}
                                        className={`w-full h-1.5 bg-stone-800 rounded-lg cursor-pointer ${
                                          card.isGK || card.position === 'GOL' ? 'accent-emerald-400' : 'accent-amber-400'
                                        }`}
                                      />
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Admin PlayStyles Management (FC 24/25 PlayStyles & PlayStyle+) */}
                {isAdmin && (
                  <div className="flex flex-col gap-4 p-4 rounded-2xl bg-gradient-to-b from-amber-500/10 to-amber-500/5 border border-amber-500/30">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 rounded-lg bg-amber-400/20 text-amber-300">
                          <Zap className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="font-display text-sm font-bold text-amber-300">
                            Estilos de Jogo (PlayStyles & PlayStyle+)
                          </h4>
                          <p className="text-[11px] text-stone-400">
                            Ative habilidades especiais e defina se é Normal (Prata) ou Plus (Dourado ✨)
                          </p>
                        </div>
                      </div>
                      <div className="px-3 py-1 rounded-full bg-amber-400/20 text-amber-300 text-xs font-bold border border-amber-400/30">
                        {(card.playstyles || []).length} Ativo(s)
                      </div>
                    </div>

                    {/* Active Playstyles Quick View Bar */}
                    {(card.playstyles || []).length > 0 && (
                      <div className="p-3 rounded-xl bg-black/40 border border-amber-500/20 flex flex-wrap items-center gap-2">
                        <span className="text-[10px] uppercase font-bold text-stone-400 mr-1">Ativos:</span>
                        {card.playstyles?.map((ps) => {
                          const def = getPlayStyleById(ps.id);
                          if (!def) return null;
                          return (
                            <div
                              key={ps.id}
                              className={`flex items-center gap-1.5 pl-1.5 pr-2 py-1 rounded-lg border text-xs font-bold shadow-sm ${
                                ps.tier === 'plus'
                                  ? 'bg-amber-400/15 border-amber-400/40 text-amber-300'
                                  : 'bg-white/10 border-white/15 text-stone-200'
                              }`}
                            >
                              <PlayStyleBadge playstyle={ps} size="xs" showTooltip={false} />
                              <span>{def.name}</span>
                              <span
                                className={`text-[9px] px-1 rounded font-black ${
                                  ps.tier === 'plus' ? 'bg-amber-400 text-stone-950' : 'bg-white/20 text-stone-300'
                                }`}
                              >
                                {ps.tier === 'plus' ? 'PLUS+' : 'Normal'}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleSetPlayStyleTier(ps.id, 'none')}
                                className="ml-1 text-stone-400 hover:text-rose-400 transition-colors"
                                title="Remover"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Search & Category Filter */}
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <div className="relative flex-1">
                        <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-stone-400" />
                        <input
                          type="text"
                          placeholder="Buscar PlayStyle por nome ou descrição..."
                          value={playstyleSearch}
                          onChange={(e) => setPlaystyleSearch(e.target.value)}
                          className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-stone-900 border border-white/15 text-stone-200 text-xs focus:outline-none focus:border-amber-400 placeholder:text-stone-500"
                        />
                        {playstyleSearch && (
                          <button
                            type="button"
                            onClick={() => setPlaystyleSearch('')}
                            className="absolute right-2.5 top-2.5 text-stone-400 hover:text-stone-200"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full">
                        <button
                          type="button"
                          onClick={() => setPlaystyleCategoryFilter('all')}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                            playstyleCategoryFilter === 'all'
                              ? 'bg-amber-400 text-stone-950 shadow'
                              : 'bg-stone-900 border border-white/10 text-stone-300 hover:bg-white/5'
                          }`}
                        >
                          Todos
                        </button>
                        {PLAYSTYLE_CATEGORIES.map((cat) => (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setPlaystyleCategoryFilter(cat.id)}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                              playstyleCategoryFilter === cat.id
                                ? 'bg-amber-400 text-stone-950 shadow'
                                : 'bg-stone-900 border border-white/10 text-stone-300 hover:bg-white/5'
                            }`}
                          >
                            {cat.name}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* PlayStyles Grid List */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-80 overflow-y-auto pr-1">
                      {PLAYSTYLES_LIST.filter((ps) => {
                        const matchesCategory =
                          playstyleCategoryFilter === 'all' || ps.category === playstyleCategoryFilter;
                        const matchesSearch =
                          !playstyleSearch ||
                          ps.name.toLowerCase().includes(playstyleSearch.toLowerCase()) ||
                          ps.description.toLowerCase().includes(playstyleSearch.toLowerCase()) ||
                          ps.categoryName.toLowerCase().includes(playstyleSearch.toLowerCase());
                        return matchesCategory && matchesSearch;
                      }).map((ps) => {
                        const activeObj = (card.playstyles || []).find((p) => p.id === ps.id);
                        const activeTier = activeObj?.tier;

                        return (
                          <div
                            key={ps.id}
                            className={`p-3 rounded-xl border transition-all flex flex-col justify-between gap-2.5 ${
                              activeTier === 'plus'
                                ? 'bg-amber-500/15 border-amber-400/50 shadow-md shadow-amber-500/10'
                                : activeTier === 'normal'
                                ? 'bg-stone-800/80 border-white/20'
                                : 'bg-stone-900/60 border-white/10 hover:border-white/20'
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <PlayStyleBadge
                                playstyle={{ id: ps.id, tier: activeTier || 'normal' }}
                                size="md"
                                showTooltip={false}
                              />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-1">
                                  <span className="font-display font-black text-xs text-stone-100 truncate">
                                    {ps.name}
                                  </span>
                                  <span className="text-[9px] uppercase font-bold text-amber-400/80 px-1.5 py-0.5 rounded bg-black/40">
                                    {ps.categoryName}
                                  </span>
                                </div>
                                <p className="text-[10px] text-stone-300 leading-snug mt-1 line-clamp-2">
                                  {ps.description}
                                </p>
                              </div>
                            </div>

                            {/* 3-State Tier Toggle Buttons */}
                            <div className="grid grid-cols-3 gap-1 pt-1.5 border-t border-white/10 text-center">
                              <button
                                type="button"
                                onClick={() => handleSetPlayStyleTier(ps.id, 'none')}
                                className={`py-1 text-[10px] font-bold rounded-lg transition-all ${
                                  !activeTier
                                    ? 'bg-stone-700 text-stone-300 border border-stone-600'
                                    : 'bg-stone-900/60 text-stone-500 hover:text-stone-300'
                                }`}
                              >
                                Inativo
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSetPlayStyleTier(ps.id, 'normal')}
                                className={`py-1 text-[10px] font-bold rounded-lg transition-all ${
                                  activeTier === 'normal'
                                    ? 'bg-white/20 text-stone-100 border border-white/40 shadow-sm'
                                    : 'bg-stone-900/60 text-stone-400 hover:text-stone-200'
                                }`}
                              >
                                Normal
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSetPlayStyleTier(ps.id, 'plus')}
                                className={`py-1 text-[10px] font-bold rounded-lg transition-all flex items-center justify-center gap-1 ${
                                  activeTier === 'plus'
                                    ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 font-black shadow-md shadow-amber-500/20'
                                    : 'bg-stone-900/60 text-amber-400/70 hover:text-amber-300'
                                }`}
                              >
                                <Sparkles className="w-2.5 h-2.5" /> PLUS+
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Admin Injury Toggle (Departamento Médico / Lesão) */}
                {isAdmin && (
                  <div
                    className={`flex flex-col gap-3 p-4 rounded-2xl border transition-all ${
                      card.isInjured
                        ? 'bg-red-950/40 border-red-500/50 shadow-lg shadow-red-950/40'
                        : 'bg-white/5 border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <AmbulanceIcon className="w-9 h-7 shrink-0" animate={card.isInjured} />
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-display text-sm font-bold text-stone-100">
                              Departamento Médico (Lesão)
                            </h4>
                            {card.isInjured && (
                              <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-black uppercase tracking-wider">
                                Ativo
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-stone-400">
                            {card.isInjured
                              ? 'Jogador marcado como lesionado. Exibe o ícone de ambulância na carta e ao lado do nome.'
                              : 'Ative para sinalizar que o atleta está lesionado no DM.'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setCard((prev) => ({
                            ...prev,
                            isInjured: !prev.isInjured,
                            injuredAt: !prev.isInjured ? Date.now() : undefined
                          }))
                        }
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                          card.isInjured
                            ? 'bg-red-600 hover:bg-red-500 text-white shadow-lg shadow-red-900/40'
                            : 'bg-white/10 hover:bg-white/20 text-stone-200 border border-white/15'
                        }`}
                      >
                        {card.isInjured ? 'Liberar do DM' : 'Ativar Lesão'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Admin Special Tier Card Selector */}
                {isAdmin && (
                  <div className="flex flex-col gap-4 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30">
                    <div>
                      <label className="text-[11px] uppercase tracking-wider text-amber-400 font-bold block mb-1.5">
                        Tipo de Carta Especial (Apenas Administrador)
                      </label>
                      <select
                        value={card.special && card.special !== 'tots' ? card.special : 'none'}
                        onChange={(e) =>
                          setCard((prev) => ({ ...prev, special: e.target.value as CardSpecialTier }))
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl border border-amber-500/30 bg-stone-900 text-stone-200 text-sm font-semibold focus:outline-none focus:border-amber-400 transition-all"
                      >
                        <option value="none">Padrão (calculado por OVR)</option>
                        <option value="motm">🏆 Melhores da Partida / FUT Champions (Bordeaux & Ouro Champanhe)</option>
                        <option value="icon">ÍCONE (Branco & Ouro Marmorizado)</option>
                        <option value="totw">TOTW (Preto e Ouro Metálico)</option>
                        <option value="totm">⚡ TOTM - Team of the Moments (Cyber Emerald & Neon Glitch)</option>
                        <option value="surprise">✨ Carta da Surpresa (Ametista, Roxo Cósmico e Cristais Dourados)</option>
                        <option value="evento">Carta de Evento (Gradiente Personalizável)</option>
                      </select>
                    </div>

                    {/* TOTM Info Card */}
                    {card.special === 'totm' && (
                      <div className="p-3.5 rounded-xl bg-gradient-to-r from-emerald-950/80 via-teal-950/60 to-stone-950 border border-emerald-500/50 flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center shrink-0">
                          <Zap className="w-4 h-4 text-emerald-400 animate-pulse" />
                        </div>
                        <div className="space-y-0.5">
                          <span className="font-display text-xs font-bold text-emerald-300 block uppercase tracking-wide">
                            Edição Especial: Team of the Moments (TOTM)
                          </span>
                          <p className="text-[11px] text-emerald-200/80">
                            Ativa a estética futurista Cyberpunk Glitch com esmeralda neon, badges metálicos holográficos e moldura angular com insígnia TOTM.
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Carta da Surpresa Info Card */}
                    {card.special === 'surprise' && (
                      <div className="p-3.5 rounded-xl bg-gradient-to-r from-purple-950/70 via-fuchsia-950/50 to-stone-950 border border-fuchsia-500/40 flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-fuchsia-500/20 border border-fuchsia-400/40 flex items-center justify-center shrink-0">
                          <Sparkles className="w-4 h-4 text-fuchsia-400 animate-pulse" />
                        </div>
                        <div className="space-y-0.5">
                          <span className="font-display text-xs font-bold text-fuchsia-300 block uppercase tracking-wide">
                            Edição Especial: Carta da Surpresa
                          </span>
                          <p className="text-[11px] text-fuchsia-200/80">
                            Ativa a moldura cósmica de Ametista estelar com cristais e cetros dourados no card FIFA do atleta.
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Customizable Event Card Colors */}
                    {card.special === 'evento' && (
                      <div className="p-3.5 rounded-xl bg-black/40 border border-amber-500/20 flex flex-col gap-3">
                        <div className="flex items-center gap-2">
                          <Palette className="w-4 h-4 text-amber-400" />
                          <span className="font-display text-xs font-bold text-amber-300">
                            Personalização de Cores do Evento (Fade)
                          </span>
                        </div>

                        {/* Presets */}
                        <div>
                          <span className="text-[10px] uppercase text-stone-400 font-bold block mb-1.5">
                            Paletas Prontas
                          </span>
                          <div className="flex flex-wrap gap-2">
                            {EVENT_COLOR_PRESETS.map((p) => (
                              <button
                                key={p.name}
                                type="button"
                                onClick={() =>
                                  setCard((prev) => ({
                                    ...prev,
                                    eventPrimaryColor: p.primary,
                                    eventSecondaryColor: p.secondary
                                  }))
                                }
                                className="px-2.5 py-1 rounded-lg text-xs font-medium border border-white/10 flex items-center gap-1.5 hover:border-amber-400 transition-all bg-stone-900/80"
                              >
                                <span
                                  className="w-3 h-3 rounded-full border border-white/20"
                                  style={{
                                    background: `linear-gradient(135deg, ${p.primary}, ${p.secondary})`
                                  }}
                                />
                                <span className="text-stone-300 text-[11px]">{p.name}</span>
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Custom Color Pickers */}
                        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/10">
                          <div>
                            <label className="text-[10px] uppercase text-stone-400 font-bold block mb-1">
                              Tom Primário (Superior)
                            </label>
                            <div className="flex items-center gap-2 bg-stone-900 px-2 py-1.5 rounded-lg border border-white/10">
                              <input
                                type="color"
                                value={card.eventPrimaryColor || '#8b2942'}
                                onChange={(e) =>
                                  setCard((prev) => ({ ...prev, eventPrimaryColor: e.target.value }))
                                }
                                className="w-7 h-7 rounded border-0 cursor-pointer bg-transparent"
                              />
                              <span className="font-mono text-xs text-stone-300 uppercase">
                                {card.eventPrimaryColor || '#8b2942'}
                              </span>
                            </div>
                          </div>

                          <div>
                            <label className="text-[10px] uppercase text-stone-400 font-bold block mb-1">
                              Tom Secundário (Fade Inferior)
                            </label>
                            <div className="flex items-center gap-2 bg-stone-900 px-2 py-1.5 rounded-lg border border-white/10">
                              <input
                                type="color"
                                value={card.eventSecondaryColor || '#1c0710'}
                                onChange={(e) =>
                                  setCard((prev) => ({ ...prev, eventSecondaryColor: e.target.value }))
                                }
                                className="w-7 h-7 rounded border-0 cursor-pointer bg-transparent"
                              />
                              <span className="font-mono text-xs text-stone-300 uppercase">
                                {card.eventSecondaryColor || '#1c0710'}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-amber-500/20 bg-black/40 flex justify-end gap-3">
          {canEditAnyField ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl font-bold text-sm text-stone-300 hover:bg-white/10 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="px-6 py-2.5 rounded-xl font-bold text-sm bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 hover:brightness-110 shadow-lg shadow-amber-500/20 transition-all flex items-center gap-2"
              >
                <Check className="w-4 h-4" />{' '}
                {saving
                  ? 'Salvando...'
                  : isCreation
                  ? 'Criar Minha Carta'
                  : isAdmin
                  ? 'Salvar Carta (ADM)'
                  : 'Salvar Minha Biometria / Foto'}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2.5 rounded-xl font-bold text-sm bg-white/10 hover:bg-white/20 text-stone-200 transition-colors"
            >
              Fechar
            </button>
          )}
        </div>
      </div>

      {/* Interactive Photo Crop & Proximity Adjustment Modal */}
      <ImageAdjustModal
        isOpen={showAdjustModal}
        imageSrc={rawImageToAdjust}
        title="Enquadrar Foto do Jogador"
        subtitle="Aproxime, afaste ou arraste a imagem para enquadrar perfeitamente seu rosto no card"
        onClose={() => {
          setShowAdjustModal(false);
          setRawImageToAdjust(null);
        }}
        onConfirm={(adjustedDataUrl) => {
          setCard((prev) => ({ ...prev, photo: adjustedDataUrl }));
        }}
      />
    </div>
  );
};
