import React, { useState } from 'react';
import { useGroup } from '../context/GroupContext';
import { useAuth } from '../context/AuthContext';
import { Shield, LogIn, ChevronRight, PlusCircle, Users, ArrowRight, AlertCircle, Sparkles } from 'lucide-react';
import { CLUB_LOGO_DEFAULT } from '../types';

interface ChoiceScreenProps {
  onEnterGroup: (groupId: string) => void;
  onOpenAccountModal: () => void;
}

export const ChoiceScreen: React.FC<ChoiceScreenProps> = ({ onEnterGroup, onOpenAccountModal }) => {
  const { myGroups, createGroup, joinGroupByCode } = useGroup();
  const { userProfile } = useAuth();

  const [view, setView] = useState<'hub' | 'create' | 'join'>('hub');
  const [newGroupName, setNewGroupName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) {
      setError('Por favor, informe o nome do grupo.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const gId = await createGroup(newGroupName);
      onEnterGroup(gId);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Erro ao criar grupo.');
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) {
      setError('Por favor, informe o código do grupo.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const gId = await joinGroupByCode(joinCode);
      onEnterGroup(gId);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Código inválido ou grupo não encontrado.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between p-4 sm:p-6">
      {/* Topbar */}
      <div className="max-w-4xl mx-auto w-full flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full overflow-hidden border border-amber-400/70 shadow flex items-center justify-center bg-transparent">
            <img
              src={CLUB_LOGO_DEFAULT}
              alt="Futsabadão FC"
              className="w-full h-full object-cover rounded-full select-none"
            />
          </div>
          <span className="font-display text-xl font-black text-amber-400">FUTSABADÃO</span>
        </div>

        {userProfile && (
          <button
            type="button"
            onClick={onOpenAccountModal}
            className="flex items-center gap-2.5 p-1.5 pr-3 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 transition-colors"
          >
            {userProfile.photo ? (
              <img
                src={userProfile.photo}
                alt={userProfile.name}
                className="w-7 h-7 rounded-full object-cover border border-amber-400"
              />
            ) : (
              <div className="w-7 h-7 rounded-full bg-stone-800 border border-amber-400 flex items-center justify-center font-bold text-[10px] text-amber-300">
                {(userProfile.name || 'J').slice(0, 2).toUpperCase()}
              </div>
            )}
            <span className="text-xs font-bold text-stone-200">{userProfile.nick}</span>
          </button>
        )}
      </div>

      {/* Main Choice Body */}
      <div className="max-w-4xl mx-auto w-full my-auto py-8">
        {view === 'hub' && (
          <div className="flex flex-col gap-8">
            <div className="text-center max-w-lg mx-auto">
              <h1 className="font-display text-3xl sm:text-4xl font-black text-white">
                Bem-vindo ao Campo, <span className="text-amber-400">{userProfile?.nick}!</span>
              </h1>
              <p className="text-sm text-stone-400 mt-1.5">
                Crie um novo Futsabadão com seus amigos ou entre em um grupo existente com um código.
              </p>
            </div>

            {/* Action Tiles Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 max-w-2xl mx-auto w-full">
              {/* Tile 1: Create Group */}
              <div
                onClick={() => {
                  setView('create');
                  setError(null);
                }}
                className="group p-8 rounded-3xl bg-gradient-to-br from-[#6e1c39]/70 via-[#3a0f1e]/80 to-[#0b0710]/95 border border-rose-500/30 hover:border-amber-400/80 shadow-2xl transition-all duration-300 transform hover:-translate-y-1.5 cursor-pointer flex flex-col items-center text-center gap-4"
              >
                <div className="w-16 h-16 rounded-2xl bg-rose-500/20 border border-rose-400/40 flex items-center justify-center text-rose-400 group-hover:scale-110 group-hover:bg-amber-400/20 group-hover:text-amber-400 transition-all">
                  <Shield className="w-8 h-8" />
                </div>
                <div>
                  <h3 className="font-display text-xl font-black text-white group-hover:text-amber-300 transition-colors">
                    CRIAR SEU FUTSABADÃO
                  </h3>
                  <p className="text-xs text-stone-400 mt-1">
                    Crie um novo racha, torne-se administrador e convide a galera.
                  </p>
                </div>
                <span className="text-xs font-bold text-amber-400 flex items-center gap-1 mt-2">
                  Criar agora <ArrowRight className="w-4 h-4" />
                </span>
              </div>

              {/* Tile 2: Join Group */}
              <div
                onClick={() => {
                  setView('join');
                  setError(null);
                }}
                className="group p-8 rounded-3xl bg-gradient-to-br from-[#54142c]/70 via-[#2a0a16]/80 to-[#0b0710]/95 border border-amber-500/30 hover:border-amber-400/80 shadow-2xl transition-all duration-300 transform hover:-translate-y-1.5 cursor-pointer flex flex-col items-center text-center gap-4"
              >
                <div className="w-16 h-16 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-400 group-hover:scale-110 transition-all">
                  <LogIn className="w-8 h-8" />
                </div>
                <div>
                  <h3 className="font-display text-xl font-black text-white group-hover:text-amber-300 transition-colors">
                    ENTRAR EM UM FUT FUT
                  </h3>
                  <p className="text-xs text-stone-400 mt-1">
                    Entre em um grupo existente com o código de 6 letras fornecido pelo admin.
                  </p>
                </div>
                <span className="text-xs font-bold text-amber-400 flex items-center gap-1 mt-2">
                  Digitar código <ArrowRight className="w-4 h-4" />
                </span>
              </div>
            </div>

            {/* My Groups List */}
            <div className="max-w-2xl mx-auto w-full flex flex-col gap-3.5">
              <h3 className="font-display text-lg text-amber-400 flex items-center gap-2">
                <Users className="w-5 h-5" /> Meus Grupos ({myGroups.length})
              </h3>

              {myGroups.length === 0 ? (
                <div className="p-8 rounded-3xl bg-white/5 border border-white/10 text-center text-stone-400 text-xs">
                  Você ainda não está em nenhum grupo. Crie um ou entre com código acima!
                </div>
              ) : (
                myGroups.map((g) => (
                  <div
                    key={g.id}
                    onClick={() => onEnterGroup(g.id)}
                    className="p-4 rounded-2xl bg-white/5 border border-white/10 hover:border-amber-400/50 hover:bg-white/10 transition-all flex items-center justify-between cursor-pointer group"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 text-stone-950 font-display text-base font-black flex items-center justify-center shadow">
                        {g.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-white group-hover:text-amber-300 transition-colors">
                          {g.name}
                        </h4>
                        <span className="text-xs text-stone-400">
                          {g.memberIds.length} membros · Código:{' '}
                          <code className="text-amber-400 font-mono font-bold">{g.code}</code>
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-stone-500 group-hover:text-amber-400 group-hover:translate-x-1 transition-all" />
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Create Group Form View */}
        {view === 'create' && (
          <div className="max-w-md mx-auto w-full p-8 rounded-3xl bg-gradient-to-br from-[#3a0f1e] to-[#0b0710] border border-amber-500/30 shadow-2xl flex flex-col gap-5">
            <div>
              <h2 className="font-display text-2xl font-black text-amber-300">Novo Futsabadão</h2>
              <p className="text-xs text-stone-400 mt-1">Você será o administrador principal deste grupo.</p>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleCreate} className="flex flex-col gap-4">
              <div>
                <label className="text-[11px] uppercase tracking-wider text-stone-400 font-bold block mb-1.5">
                  Nome do Grupo
                </label>
                <input
                  type="text"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  placeholder="Ex: Racha da Vila, Fut dos Amigos..."
                  className="w-full px-4 py-3 rounded-xl border border-white/15 bg-white/5 text-white text-sm focus:outline-none focus:border-amber-400 font-bold"
                />
              </div>

              <div className="flex gap-3 mt-2">
                <button
                  type="button"
                  onClick={() => setView('hub')}
                  className="flex-1 py-3 rounded-xl font-bold text-stone-300 bg-white/10 hover:bg-white/20 transition-colors"
                >
                  Voltar
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-2 py-3 rounded-xl font-bold bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 hover:brightness-110 shadow-lg shadow-amber-500/20 transition-all flex items-center justify-center gap-2"
                >
                  <PlusCircle className="w-4 h-4" /> {loading ? 'Criando...' : 'CRIAR GRUPO'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Join Group Form View */}
        {view === 'join' && (
          <div className="max-w-md mx-auto w-full p-8 rounded-3xl bg-gradient-to-br from-[#54142c] to-[#0b0710] border border-amber-500/30 shadow-2xl flex flex-col gap-5">
            <div>
              <h2 className="font-display text-2xl font-black text-amber-300">Entrar em um Grupo</h2>
              <p className="text-xs text-stone-400 mt-1">Peça o código de 6 letras para o administrador do racha.</p>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleJoin} className="flex flex-col gap-4">
              <div>
                <label className="text-[11px] uppercase tracking-wider text-stone-400 font-bold block mb-1.5">
                  Código do Grupo
                </label>
                <input
                  type="text"
                  maxLength={10}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="Ex: A1B2C3"
                  className="w-full px-4 py-3 rounded-xl border border-white/15 bg-white/5 text-amber-300 text-lg font-mono font-black tracking-widest text-center uppercase focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="flex gap-3 mt-2">
                <button
                  type="button"
                  onClick={() => setView('hub')}
                  className="flex-1 py-3 rounded-xl font-bold text-stone-300 bg-white/10 hover:bg-white/20 transition-colors"
                >
                  Voltar
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-2 py-3 rounded-xl font-bold bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 hover:brightness-110 shadow-lg shadow-amber-500/20 transition-all flex items-center justify-center gap-2"
                >
                  <LogIn className="w-4 h-4" /> {loading ? 'Entrando...' : 'ENTRAR NO GRUPO'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      <div className="w-full text-center text-[11px] text-stone-500">
        Futsabadão · Sincronização Cloud Firestore
      </div>
    </div>
  );
};
