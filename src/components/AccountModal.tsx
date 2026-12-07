import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Settings, Cloud, LogOut, Trash2, X, Check, User, Camera, Upload, Crop } from 'lucide-react';
import { ImageAdjustModal } from './ImageAdjustModal';
import { compressImage } from '../lib/imageCompressor';

interface AccountModalProps {
  onClose: () => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({ onClose }) => {
  const { userProfile, updateUserProfile, updatePlayerCard, logout, deleteUserAccount } = useAuth();

  const [nick, setNick] = useState(userProfile?.nick || '');
  const [bio, setBio] = useState(userProfile?.bio || '');
  const [saving, setSaving] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Profile image adjustment modal state
  const [rawImageToAdjust, setRawImageToAdjust] = useState<string | null>(null);
  const [showAdjustModal, setShowAdjustModal] = useState<boolean>(false);

  if (!userProfile) return null;

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      // Pré-redimensiona via utilitário de imagem para resolução ideal (1024x1024 / 512x512)
      // reduzindo o consumo de memória, tráfego e acelerando o crop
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
      e.target.value = '';
    }
  };

  const handleConfirmPhoto = async (adjustedDataUrl: string) => {
    try {
      await updateUserProfile({ photo: adjustedDataUrl });
      await updatePlayerCard({ photo: adjustedDataUrl });
    } catch (err) {
      console.error('Erro ao atualizar foto de perfil:', err);
    }
  };

  const handleSaveProfile = async () => {
    setSaving(true);
    try {
      await updateUserProfile({
        nick: nick.trim() || userProfile.name.split(' ')[0],
        bio: bio.trim()
      });
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      await deleteUserAccount();
      onClose();
    } catch (err) {
      console.error(err);
      alert('Por segurança, faça login novamente antes de excluir sua conta.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="relative w-full max-w-md bg-gradient-to-br from-[#2a0a16] to-[#0b0710] border border-amber-500/30 rounded-3xl p-6 shadow-2xl flex flex-col gap-5">
        {/* Header */}
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-400/20 text-amber-400">
              <Settings className="w-5 h-5" />
            </div>
            <h3 className="font-display text-xl font-bold text-amber-300">Minha Conta</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Profile Card Summary */}
        <div className="p-4 rounded-2xl bg-white/5 border border-white/10 flex items-center gap-3.5">
          <div className="relative group shrink-0">
            {userProfile.photo ? (
              <img
                src={userProfile.photo}
                alt={userProfile.name}
                className="w-16 h-16 rounded-full object-cover border-2 border-amber-400/60 shadow-md"
              />
            ) : (
              <div className="w-16 h-16 rounded-full bg-stone-800 border-2 border-amber-400/60 flex items-center justify-center font-bold text-lg text-amber-300 shadow-md">
                {(userProfile.name || 'J').slice(0, 2).toUpperCase()}
              </div>
            )}
            <label
              className="absolute inset-0 rounded-full bg-black/60 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-amber-300 cursor-pointer transition-opacity text-[10px] font-bold"
              title="Trocar Foto"
            >
              <Camera className="w-4 h-4 text-amber-400" />
              <span>Trocar</span>
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoSelect}
                className="hidden"
              />
            </label>
          </div>

          <div className="flex-1 min-w-0">
            <h4 className="font-bold text-sm text-white truncate">{userProfile.name}</h4>
            <p className="text-xs text-stone-400 truncate">{userProfile.email}</p>
            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
              <label className="text-[11px] font-bold text-amber-300 hover:text-amber-200 cursor-pointer flex items-center gap-1 bg-amber-400/10 hover:bg-amber-400/20 px-2.5 py-1 rounded-full border border-amber-400/30 transition-all">
                <Upload className="w-3 h-3 text-amber-400" />
                <span>Nova Foto</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoSelect}
                  className="hidden"
                />
              </label>

              {userProfile.photo && (
                <button
                  type="button"
                  onClick={() => {
                    setRawImageToAdjust(userProfile.photo);
                    setShowAdjustModal(true);
                  }}
                  className="text-[11px] font-bold text-stone-300 hover:text-white cursor-pointer flex items-center gap-1 bg-white/5 hover:bg-white/10 px-2.5 py-1 rounded-full border border-white/15 transition-all"
                  title="Ajustar o zoom e enquadramento da foto atual"
                >
                  <Crop className="w-3 h-3 text-amber-400" />
                  <span>Ajustar Zoom</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Profile Edit Fields */}
        <div className="flex flex-col gap-3">
          <div>
            <label className="text-[11px] uppercase tracking-wider text-stone-400 font-bold block mb-1">
              Apelido na Quadra
            </label>
            <input
              type="text"
              value={nick}
              onChange={(e) => setNick(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-white/5 text-white text-sm focus:outline-none focus:border-amber-400"
            />
          </div>

          <div>
            <label className="text-[11px] uppercase tracking-wider text-stone-400 font-bold block mb-1">
              Descrição / Bio
            </label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Fale sobre seu estilo de futebol..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-white/5 text-white text-sm focus:outline-none focus:border-amber-400 resize-none"
            />
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-2.5 pt-2 border-t border-white/10">
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveProfile}
            className="w-full py-2.5 rounded-xl font-bold bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 hover:brightness-110 shadow transition-all flex items-center justify-center gap-2 text-sm"
          >
            <Check className="w-4 h-4" /> {saving ? 'Salvando...' : 'Salvar Alterações'}
          </button>

          <button
            type="button"
            onClick={async () => {
              await logout();
              onClose();
            }}
            className="w-full py-2.5 rounded-xl font-bold bg-white/5 hover:bg-white/10 text-stone-300 border border-white/10 transition-colors flex items-center justify-center gap-2 text-sm"
          >
            <LogOut className="w-4 h-4 text-amber-400" /> Sair da Conta
          </button>

          {!showDeleteConfirm ? (
            <button
              type="button"
              onClick={() => setShowDeleteConfirm(true)}
              className="w-full py-2 rounded-xl text-xs font-bold text-rose-400 hover:bg-rose-500/10 transition-colors flex items-center justify-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" /> Excluir Minha Conta
            </button>
          ) : (
            <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex flex-col gap-2 text-center">
              <p className="text-xs text-rose-200">
                Tem certeza? Isso apagará seu perfil, cartas e participação em todos os grupos.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(false)}
                  className="flex-1 py-1.5 rounded-lg text-xs font-bold bg-white/10 text-stone-300"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDeleteAccount}
                  className="flex-1 py-1.5 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white"
                >
                  {deleting ? 'Excluindo...' : 'Sim, Excluir'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Profile Photo Adjustment Modal */}
      <ImageAdjustModal
        isOpen={showAdjustModal}
        imageSrc={rawImageToAdjust}
        title="Ajustar Foto de Perfil"
        subtitle="Aproxime, afaste ou arraste a imagem para enquadrar perfeitamente seu rosto"
        onClose={() => {
          setShowAdjustModal(false);
          setRawImageToAdjust(null);
        }}
        onConfirm={handleConfirmPhoto}
      />
    </div>
  );
};
