import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useGroup } from '../context/GroupContext';
import { PlayerCard, getBiometryModifiers, calculateOVR } from '../types';
import { X } from 'lucide-react';

interface BiometryPromptModalProps {
  currentCard: PlayerCard;
  onClose?: () => void;
}

export const BiometryPromptModal: React.FC<BiometryPromptModalProps> = ({ currentCard, onClose }) => {
  const { firebaseUser, userProfile } = useAuth();
  const { updateMemberCard } = useGroup();

  const [dismissed, setDismissed] = useState<boolean>(() => {
    return sessionStorage.getItem('futsabadao_dismissed_biometry') === 'true';
  });

  const [height, setHeight] = useState<number>(currentCard.height || 175);
  const [weight, setWeight] = useState<number>(currentCard.weight || 72);
  const [saving, setSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  if (!firebaseUser || dismissed) return null;

  // If user already has valid height and weight (> 0), don't show the modal
  const hasBiometry =
    currentCard.height &&
    currentCard.height > 0 &&
    currentCard.weight &&
    currentCard.weight > 0;

  if (hasBiometry) return null;

  const handleDismiss = () => {
    sessionStorage.setItem('futsabadao_dismissed_biometry', 'true');
    setDismissed(true);
    if (onClose) onClose();
  };

  // Calculate live preview with biometry modifiers
  const previewCard: PlayerCard = {
    ...currentCard,
    height: Number(height) || 0,
    weight: Number(weight) || 0
  };
  const previewOvr = calculateOVR(previewCard);
  const mods = getBiometryModifiers(Number(height) || 0, Number(weight) || 0);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!height || height < 120 || height > 230) {
      setErrorMsg('Por favor informe uma altura válida entre 120cm e 230cm.');
      return;
    }
    if (!weight || weight < 35 || weight > 160) {
      setErrorMsg('Por favor informe um peso válido entre 35kg e 160kg.');
      return;
    }

    setSaving(true);
    setErrorMsg('');
    try {
      await updateMemberCard(firebaseUser.uid, {
        height: Number(height),
        weight: Number(weight),
        updatedAt: Date.now()
      });
    } catch (err: any) {
      setErrorMsg('Erro ao salvar biometria. Tente novamente.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      id="biometry-prompt-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in"
    >
      <div className="bg-stone-900 border-2 border-amber-500/40 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden p-6 text-stone-100 relative">
        <button
          type="button"
          onClick={handleDismiss}
          className="absolute top-4 right-4 p-1.5 rounded-full bg-white/5 hover:bg-white/10 text-stone-400 hover:text-white transition-colors"
          title="Fechar"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4 pr-8">
          <div className="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-2xl">
            ⚖️
          </div>
          <div>
            <h2 className="text-xl font-display font-black text-amber-400">
              Complete sua Biometria
            </h2>
            <p className="text-xs text-stone-400">
              Configure sua altura e peso para calibrar o OVER e atributos da sua carta.
            </p>
          </div>
        </div>

        <div className="bg-stone-950/80 rounded-xl p-4 border border-stone-800 mb-5">
          <div className="flex justify-between items-center mb-3 pb-2 border-b border-stone-800/60">
            <span className="text-xs font-semibold text-stone-400">Jogador:</span>
            <span className="text-sm font-bold text-amber-300">
              {userProfile?.nick || userProfile?.name || 'Seu Jogador'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="bg-stone-900/90 rounded-lg p-2 border border-stone-800">
              <span className="text-[10px] text-stone-400 font-bold block">OVERALL</span>
              <span className="text-2xl font-black text-amber-400 font-display">
                {previewOvr}
              </span>
            </div>
            <div className="bg-stone-900/90 rounded-lg p-2 border border-stone-800">
              <span className="text-[10px] text-stone-400 font-bold block">MOD. PAC</span>
              <span
                className={`text-lg font-black font-display ${
                  mods.pacMod > 0
                    ? 'text-emerald-400'
                    : mods.pacMod < 0
                    ? 'text-rose-400'
                    : 'text-stone-300'
                }`}
              >
                {mods.pacMod > 0 ? `+${mods.pacMod}` : mods.pacMod}
              </span>
            </div>
            <div className="bg-stone-900/90 rounded-lg p-2 border border-stone-800">
              <span className="text-[10px] text-stone-400 font-bold block">MOD. PHY</span>
              <span
                className={`text-lg font-black font-display ${
                  mods.phyMod > 0
                    ? 'text-emerald-400'
                    : mods.phyMod < 0
                    ? 'text-rose-400'
                    : 'text-stone-300'
                }`}
              >
                {mods.phyMod > 0 ? `+${mods.phyMod}` : mods.phyMod}
              </span>
            </div>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-stone-300 mb-1.5 flex justify-between">
              <span>Altura (em centímetros):</span>
              <span className="text-amber-400 font-bold">
                {height ? `${(height / 100).toFixed(2).replace('.', ',')} m` : '--'}
              </span>
            </label>
            <div className="relative">
              <input
                type="number"
                min={120}
                max={230}
                value={height}
                onChange={(e) => setHeight(Number(e.target.value))}
                placeholder="Ex: 178"
                required
                className="w-full px-4 py-2.5 bg-stone-950 border border-stone-700 rounded-xl text-stone-100 font-bold focus:outline-none focus:border-amber-400 text-sm"
              />
              <span className="absolute right-3.5 top-2.5 text-xs text-stone-500 font-bold">
                cm
              </span>
            </div>
            <p className="text-[11px] text-stone-500 mt-1">
              * Jogadores mais ágeis/baixos ganham ritmo; jogadores mais altos ganham presença física.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-300 mb-1.5 flex justify-between">
              <span>Peso (em quilogramas):</span>
              <span className="text-amber-400 font-bold">{weight ? `${weight} kg` : '--'}</span>
            </label>
            <div className="relative">
              <input
                type="number"
                min={35}
                max={160}
                value={weight}
                onChange={(e) => setWeight(Number(e.target.value))}
                placeholder="Ex: 75"
                required
                className="w-full px-4 py-2.5 bg-stone-950 border border-stone-700 rounded-xl text-stone-100 font-bold focus:outline-none focus:border-amber-400 text-sm"
              />
              <span className="absolute right-3.5 top-2.5 text-xs text-stone-500 font-bold">
                kg
              </span>
            </div>
          </div>

          {errorMsg && (
            <div className="p-2.5 bg-rose-500/10 border border-rose-500/30 rounded-lg text-rose-300 text-xs">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3 px-4 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-black rounded-xl shadow-lg transition-all transform active:scale-95 disabled:opacity-50 text-sm tracking-wide mt-2"
          >
            {saving ? 'Salvando...' : 'Salvar Biometria e Entrar'}
          </button>

          <button
            type="button"
            onClick={handleDismiss}
            className="w-full py-2 text-center text-xs font-bold text-stone-400 hover:text-amber-300 transition-colors"
          >
            Preencher mais tarde (Acessar o App)
          </button>
        </form>
      </div>
    </div>
  );
};
