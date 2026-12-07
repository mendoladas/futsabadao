import React, { useState, useEffect, useRef } from 'react';
import { useGroup } from '../context/GroupContext';
import { useAuth } from '../context/AuthContext';
import { Send, Clock, MessageSquare } from 'lucide-react';

export const GroupChat: React.FC = () => {
  const { currentGroup, chatMessages, sendChatMsg } = useGroup();
  const { firebaseUser } = useAuth();

  const [inputMessage, setInputMessage] = useState('');
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [chatMessages]);

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputMessage.trim() || sending) return;

    setSending(true);
    try {
      await sendChatMsg(inputMessage);
      setInputMessage('');
    } catch (err) {
      console.error(err);
    } finally {
      setSending(false);
    }
  };

  if (!currentGroup) return null;

  return (
    <div className="flex flex-col gap-4 max-w-2xl mx-auto w-full">
      <div>
        <h2 className="font-display text-2xl font-black text-amber-300">Chat do Futsabadão</h2>
        <p className="text-xs text-stone-400 flex items-center gap-1.5 mt-0.5">
          <Clock className="w-3.5 h-3.5 text-amber-400" />
          Mensagens sincronizadas em tempo real e mantidas por 24 horas.
        </p>
      </div>

      {/* Chat Container */}
      <div className="h-[60vh] flex flex-col rounded-3xl bg-black/40 border border-amber-500/20 shadow-2xl overflow-hidden">
        {/* Messages List */}
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
          {chatMessages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center gap-2 text-stone-400">
              <MessageSquare className="w-8 h-8 opacity-40 text-amber-400" />
              <p className="text-xs">Nenhuma mensagem recente no grupo.</p>
              <p className="text-[11px] opacity-70">Comece o papo sobre o próximo racha!</p>
            </div>
          ) : (
            chatMessages.map((msg) => {
              const isMe = msg.userId === firebaseUser?.uid;
              const timeStr = new Date(msg.ts).toLocaleTimeString('pt-BR', {
                hour: '2-digit',
                minute: '2-digit'
              });

              return (
                <div
                  key={msg.id}
                  className={`max-w-[78%] p-3 rounded-2xl flex flex-col ${
                    isMe
                      ? 'self-end bg-gradient-to-br from-[#8c2648] to-[#54142c] text-white rounded-br-sm shadow-md'
                      : 'self-start bg-white/10 text-stone-100 rounded-bl-sm border border-white/10'
                  }`}
                >
                  {!isMe && (
                    <span className="text-[11px] font-black text-amber-400 mb-0.5">{msg.userName}</span>
                  )}
                  <p className="text-sm break-words leading-relaxed">{msg.text}</p>
                  <span className="text-[10px] text-stone-300 opacity-70 self-end mt-1">{timeStr}</span>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Chat Input Bar */}
        <form
          onSubmit={handleSendMessage}
          className="p-3 border-t border-white/10 bg-black/50 flex items-center gap-2"
        >
          <input
            type="text"
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            placeholder="Digite uma mensagem para a galera..."
            className="flex-1 px-4 py-2.5 rounded-xl border border-white/15 bg-white/5 text-white text-sm focus:outline-none focus:border-amber-400 transition-all placeholder:text-stone-500"
          />
          <button
            type="submit"
            disabled={!inputMessage.trim() || sending}
            className="p-3 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 hover:brightness-110 disabled:opacity-40 transition-all shadow"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
