import React, { useState } from 'react';
import { useGroup } from '../context/GroupContext';
import { PitchPosition, OutfieldAttributes, GoalkeeperAttributes } from '../types';
import { UserPlus, X, Upload, Check, Shield, Sparkles, Award } from 'lucide-react';

interface AddGuestModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AddGuestModal: React.FC<AddGuestModalProps> = ({ isOpen, onClose }) => {
  const { addGuestMember } = useGroup();

  const [name, setName] = useState('');
  const [nick, setNick] = useState('');
  const [position, setPosition] = useState<PitchPosition>('MEI');
  const [photo, setPhoto] = useState<string>('');
  const [ovrPreset, setOvrPreset] = useState<'base' | 'normal' | 'destaque' | 'craque'>('normal');
  const [showAdvancedAttrs, setShowAdvancedAttrs] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Custom attributes
  const [outfieldAttrs, setOutfieldAttrs] = useState<OutfieldAttributes>({
    PAC: 72,
    SHO: 72,
    PAS: 72,
    CON: 73,
    DEF: 68,
    PHY: 71
  });

  const [gkAttrs, setGkAttrs] = useState<GoalkeeperAttributes>({
    DIV: 74,
    HAN: 72,
    KIC: 70,
    REF: 76,
    POS: 73,
    SPE: 62
  });

  if (!isOpen) return null;

  const handlePresetChange = (preset: 'base' | 'normal' | 'destaque' | 'craque') => {
    setOvrPreset(preset);
    const valMap = {
      base: 66,
      normal: 72,
      destaque: 79,
      craque: 84
    };
    const baseVal = valMap[preset];

    setOutfieldAttrs({
      PAC: baseVal,
      SHO: baseVal,
      PAS: baseVal,
      CON: baseVal + 1,
      DEF: position === 'DEF' || position === 'LAT' || position === 'VOL' ? baseVal + 2 : baseVal - 3,
      PHY: baseVal
    });

    setGkAttrs({
      DIV: baseVal + 2,
      HAN: baseVal,
      KIC: baseVal - 2,
      REF: baseVal + 3,
      POS: baseVal + 1,
      SPE: Math.max(50, baseVal - 10)
    });
  };

  const handlePositionChange = (pos: PitchPosition) => {
    setPosition(pos);
    if (pos === 'GOL') {
      // GK default
    } else {
      setOutfieldAttrs((prev) => ({
        ...prev,
        DEF: pos === 'DEF' || pos === 'LAT' || pos === 'VOL' ? Math.max(prev.DEF, 74) : prev.DEF,
        SHO: pos === 'ATA' ? Math.max(prev.SHO, 76) : prev.SHO
      }));
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      if (typeof event.target?.result === 'string') {
        setPhoto(event.target.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFeedback({ type: 'error', text: 'Por favor, informe o nome do convidado.' });
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);

    const isGK = position === 'GOL';
    const res = await addGuestMember({
      name: name.trim(),
      nick: nick.trim() || name.trim(),
      position,
      isGK,
      photo: photo || undefined,
      attrs: outfieldAttrs,
      gkAttrs: gkAttrs
    });

    setIsSubmitting(false);

    if (res.success) {
      setFeedback({ type: 'success', text: res.message });
      setTimeout(() => {
        onClose();
        setName('');
        setNick('');
        setPhoto('');
        setFeedback(null);
      }, 1000);
    } else {
      setFeedback({ type: 'error', text: res.message });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-fadeIn">
      <div className="relative w-full max-w-lg bg-stone-900 border-2 border-amber-500/50 rounded-3xl p-5 sm:p-6 shadow-2xl flex flex-col max-h-[92vh] overflow-hidden space-y-4 animate-scaleUp">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 shrink-0 pb-3 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-400/20 border border-amber-400/40 text-amber-400 flex items-center justify-center shadow-md shrink-0">
              <UserPlus className="w-6 h-6 stroke-[2.5]" />
            </div>
            <div>
              <h3 className="font-display text-base sm:text-lg font-black text-white flex items-center gap-2">
                Adicionar Convidado
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30 uppercase">
                  Sem Login
                </span>
              </h3>
              <p className="text-xs text-stone-400">
                Gere uma carta avulsa. O atleta poderá jogar, pontuar e você pode apagar o perfil a qualquer momento.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-stone-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto space-y-4 pr-1 custom-scrollbar">
          {feedback && (
            <div
              className={`p-3 rounded-2xl text-xs font-bold border flex items-center gap-2 ${
                feedback.type === 'success'
                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                  : 'bg-rose-500/20 border-rose-500/40 text-rose-300'
              }`}
            >
              {feedback.type === 'success' ? <Check className="w-4 h-4 shrink-0" /> : <X className="w-4 h-4 shrink-0" />}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Nome e Apelido */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-stone-400 block mb-1">
                Nome do Convidado *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Carlos Eduardo"
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/15 text-white text-xs font-bold focus:outline-none focus:border-amber-400 placeholder-stone-500"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-stone-400 block mb-1">
                Apelido na Carta
              </label>
              <input
                type="text"
                value={nick}
                onChange={(e) => setNick(e.target.value)}
                placeholder="Ex: Cadu (Convidado)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/15 text-white text-xs font-bold focus:outline-none focus:border-amber-400 placeholder-stone-500"
              />
            </div>
          </div>

          {/* Foto e Prévia */}
          <div className="flex items-center gap-4 p-3 rounded-2xl bg-white/5 border border-white/10">
            <div className="w-14 h-14 rounded-2xl overflow-hidden bg-stone-800 border-2 border-amber-400/40 flex items-center justify-center shrink-0 shadow-inner">
              {photo ? (
                <img src={photo} alt="" className="w-full h-full object-cover" />
              ) : (
                <span className="font-display font-black text-amber-300 text-base">
                  {(nick || name || 'C').slice(0, 2).toUpperCase()}
                </span>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <span className="text-xs font-bold text-stone-200 block">Foto da Carta (Opcional)</span>
              <span className="text-[10px] text-stone-400 block mb-2">
                Envie uma foto do atleta ou usaremos as iniciais coloridas.
              </span>
              <div className="flex items-center gap-2">
                <label className="px-3 py-1.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 text-amber-300 border border-amber-400/40 text-[11px] font-bold cursor-pointer transition-all flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Escolher Foto</span>
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>
                {photo && (
                  <button
                    type="button"
                    onClick={() => setPhoto('')}
                    className="px-2.5 py-1.5 rounded-xl bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[11px] font-bold hover:bg-rose-500/30 transition-all"
                  >
                    Remover
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Posição */}
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-400 block mb-1.5">
              Posição em Campo
            </label>
            <div className="grid grid-cols-6 gap-1.5">
              {(['GOL', 'DEF', 'LAT', 'VOL', 'MEI', 'ATA'] as PitchPosition[]).map((pos) => {
                const isSelected = position === pos;
                return (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => handlePositionChange(pos)}
                    className={`py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-amber-400 text-stone-950 shadow-md ring-1 ring-amber-300'
                        : 'bg-white/5 text-stone-300 hover:bg-white/10 border border-white/10'
                    }`}
                  >
                    {pos}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Nível / OVR Preset */}
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-400 block mb-1.5">
              Nível Técnico Inicial (OVR)
            </label>
            <div className="grid grid-cols-4 gap-2">
              {[
                { id: 'base', label: 'Base', ovr: '~66' },
                { id: 'normal', label: 'Médio', ovr: '~72' },
                { id: 'destaque', label: 'Destaque', ovr: '~79' },
                { id: 'craque', label: 'Craque', ovr: '~84' }
              ].map((p) => {
                const isSelected = ovrPreset === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handlePresetChange(p.id as any)}
                    className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-amber-400/20 border-amber-400 text-amber-300 font-bold'
                        : 'bg-white/5 border-white/10 text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    <span className="block text-xs font-bold">{p.label}</span>
                    <span className="text-[10px] text-stone-500 block font-mono">{p.ovr} OVR</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Toggle Atributos Detalhados */}
          <div>
            <button
              type="button"
              onClick={() => setShowAdvancedAttrs(!showAdvancedAttrs)}
              className="text-[11px] font-bold text-amber-400 hover:text-amber-300 transition-colors flex items-center gap-1"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{showAdvancedAttrs ? 'Ocultar Atributos Detalhados' : 'Personalizar Atributos Detalhados (Opcional)'}</span>
            </button>

            {showAdvancedAttrs && (
              <div className="mt-3 p-3.5 rounded-2xl bg-black/40 border border-white/10 space-y-2.5 animate-fadeIn">
                {position === 'GOL' ? (
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    {(['DIV', 'HAN', 'KIC', 'REF', 'POS', 'SPE'] as (keyof GoalkeeperAttributes)[]).map((attr) => (
                      <div key={attr} className="flex flex-col gap-1">
                        <span className="text-[10px] font-bold text-stone-400">{attr}</span>
                        <input
                          type="number"
                          min={40}
                          max={99}
                          value={gkAttrs[attr] || 70}
                          onChange={(e) =>
                            setGkAttrs((prev) => ({ ...prev, [attr]: Number(e.target.value) || 70 }))
                          }
                          className="px-2 py-1 rounded-lg bg-stone-900 border border-white/15 text-white text-center font-bold"
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    {(['PAC', 'SHO', 'PAS', 'CON', 'DEF', 'PHY'] as (keyof OutfieldAttributes)[]).map((attr) => (
                      <div key={attr} className="flex flex-col gap-1">
                        <span className="text-[10px] font-bold text-stone-400">{attr}</span>
                        <input
                          type="number"
                          min={40}
                          max={99}
                          value={outfieldAttrs[attr] || 70}
                          onChange={(e) =>
                            setOutfieldAttrs((prev) => ({ ...prev, [attr]: Number(e.target.value) || 70 }))
                          }
                          className="px-2 py-1 rounded-lg bg-stone-900 border border-white/15 text-white text-center font-bold"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Dica da Diretriz */}
          <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-200/90 leading-relaxed">
            💡 <strong>Pronto para jogar:</strong> O atleta aparecerá automaticamente no elenco, lista de presença dos jogos, sorteios de times e estatísticas de gols e assistências. Um botão de lixeira vermelho estará sempre disponível no perfil dele caso deseje apagá-lo.
          </div>

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-white/10 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/15 text-stone-300 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !name.trim()}
              className="px-5 py-2.5 rounded-xl font-display text-xs font-black uppercase tracking-wider bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 hover:brightness-110 text-stone-950 shadow-lg shadow-amber-500/25 transition-all flex items-center gap-1.5 active:scale-95 disabled:opacity-40 cursor-pointer"
            >
              {isSubmitting ? (
                <span>Criando...</span>
              ) : (
                <>
                  <UserPlus className="w-3.5 h-3.5 stroke-[3]" />
                  <span>Gerar Convidado</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
