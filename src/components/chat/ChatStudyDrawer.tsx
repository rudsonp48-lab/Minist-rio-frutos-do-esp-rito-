import { useState, useEffect } from 'react';
import {
  BookOpen,
  Search,
  Edit3,
  ListTodo,
  X,
  Plus,
  Copy,
  Check,
  Send,
  Trash2,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { BIBLE_STRUCTURE } from '../../lib/bibleData';
import {
  BIBLE_TRANSLATIONS,
  BibleVerse,
  getChapterVerses,
  searchBibleByKeyword,
  searchVerseByReference,
} from '../../services/bibleService';

interface StudyTopic {
  id: string;
  title: string;
  createdAt: string;
}

interface ChatStudyDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  contextKey: string;
  contextLabel: string;
  onSendTextToChat?: (text: string) => void;
  onSendVerseToChat?: (verse: { reference: string; text: string; version: string }) => void;
}

export default function ChatStudyDrawer({
  isOpen,
  onClose,
  contextKey,
  contextLabel,
  onSendTextToChat,
  onSendVerseToChat,
}: ChatStudyDrawerProps) {
  const [activeTab, setActiveTab] = useState<'bible' | 'notes' | 'topics'>('bible');

  // Bible Search & Reading State
  const [translation, setTranslation] = useState<string>('acf');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBook, setSelectedBook] = useState<string>('João');
  const [selectedChapter, setSelectedChapter] = useState<number>(3);
  const [verses, setVerses] = useState<BibleVerse[]>([]);
  const [bibleLoading, setBibleLoading] = useState(false);
  const [bibleInfo, setBibleInfo] = useState<string>('João 3');

  // Notes State (persisted per conversation/channel)
  const notesStorageKey = `chat_study_notes_${contextKey}`;
  const topicsStorageKey = `chat_study_topics_${contextKey}`;

  const [noteTitle, setNoteTitle] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(notesStorageKey);
      return saved ? JSON.parse(saved).title || '' : '';
    } catch {
      return '';
    }
  });
  const [noteBody, setNoteBody] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(notesStorageKey);
      return saved ? JSON.parse(saved).body || '' : '';
    } catch {
      return '';
    }
  });
  const [copiedNote, setCopiedNote] = useState(false);

  // Topics State
  const [topics, setTopics] = useState<StudyTopic[]>(() => {
    try {
      const saved = localStorage.getItem(topicsStorageKey);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [newTopicInput, setNewTopicInput] = useState('');

  // Sync notes & topics when conversation changes
  useEffect(() => {
    try {
      const savedNote = localStorage.getItem(notesStorageKey);
      if (savedNote) {
        const parsed = JSON.parse(savedNote);
        setNoteTitle(parsed.title || '');
        setNoteBody(parsed.body || '');
      } else {
        setNoteTitle('');
        setNoteBody('');
      }
      const savedTopics = localStorage.getItem(topicsStorageKey);
      setTopics(savedTopics ? JSON.parse(savedTopics) : []);
    } catch {}
  }, [notesStorageKey, topicsStorageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(notesStorageKey, JSON.stringify({ title: noteTitle, body: noteBody }));
    } catch {}
  }, [noteTitle, noteBody, notesStorageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(topicsStorageKey, JSON.stringify(topics));
    } catch {}
  }, [topics, topicsStorageKey]);

  const loadChapter = async (book: string, chapter: number, trans = translation) => {
    setBibleLoading(true);
    try {
      const data = await getChapterVerses(book, chapter, trans);
      setVerses(data);
      setBibleInfo(`${book} ${chapter}`);
    } catch {
      setVerses([]);
      setBibleInfo('Não foi possível carregar este capítulo.');
    } finally {
      setBibleLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && verses.length === 0) {
      void loadChapter(selectedBook, selectedChapter, translation);
    }
  }, [isOpen]);

  const handleBibleSearch = async (e?: React.FormEvent, overrideQuery?: string) => {
    if (e) e.preventDefault();
    const q = (overrideQuery ?? searchQuery).trim();
    if (!q) {
      void loadChapter(selectedBook, selectedChapter, translation);
      return;
    }

    setBibleLoading(true);
    try {
      // Check if it looks like a reference (e.g. "João 3:16" or "Salmos 23")
      const refMatch = q.match(/^(.+?)\s+(\d+)(?::(\d+))?$/);
      if (refMatch) {
        if (refMatch[3]) {
          const single = await searchVerseByReference(q, translation);
          setVerses([single]);
          setBibleInfo(`${single.book_name} ${single.chapter}:${single.verse}`);
        } else {
          const chNum = parseInt(refMatch[2], 10);
          const chVerses = await getChapterVerses(refMatch[1], chNum, translation);
          setVerses(chVerses);
          setBibleInfo(`${chVerses[0]?.book_name || refMatch[1]} ${chNum}`);
        }
      } else {
        const matches = await searchBibleByKeyword(q, translation, 25);
        setVerses(matches);
        setBibleInfo(
          matches.length > 0
            ? `${matches.length} versículos com "${q}"`
            : `Nenhum resultado para "${q}"`
        );
      }
    } catch {
      setVerses([]);
      setBibleInfo(`Nenhum resultado encontrado para "${q}"`);
    } finally {
      setBibleLoading(false);
    }
  };

  const handleAppendVerseToNotes = (v: BibleVerse) => {
    const ref = `${v.book_name} ${v.chapter}:${v.verse}`;
    const snippet = `\n📖 ${ref} (${translation.toUpperCase()}):\n"${v.text}"\n`;
    setNoteBody((prev) => (prev ? `${prev}${snippet}` : snippet.trimStart()));
    setActiveTab('notes');
  };

  const handleAddTopic = (e: React.FormEvent) => {
    e.preventDefault();
    const t = newTopicInput.trim();
    if (!t) return;
    setTopics((prev) => [
      { id: `tp_${Date.now()}`, title: t, createdAt: new Date().toISOString() },
      ...prev,
    ]);
    setNewTopicInput('');
  };

  const handleTopicToNotes = (topicTitle: string) => {
    if (!noteTitle.trim()) {
      setNoteTitle(topicTitle);
    } else {
      setNoteBody((prev) => (prev ? `${prev}\n\n📌 ${topicTitle}\n` : `📌 ${topicTitle}\n`));
    }
    setActiveTab('notes');
  };

  const handleTopicToBible = (topicTitle: string) => {
    setSearchQuery(topicTitle);
    setActiveTab('bible');
    void handleBibleSearch(undefined, topicTitle);
  };

  const handleCopyNote = () => {
    const full = `${noteTitle ? `📝 ${noteTitle}\n\n` : ''}${noteBody}`;
    if (!full.trim()) return;
    navigator.clipboard.writeText(full);
    setCopiedNote(true);
    setTimeout(() => setCopiedNote(false), 2000);
  };

  const currentBookMeta = BIBLE_STRUCTURE.find((b) => b.book === selectedBook) || BIBLE_STRUCTURE[0];

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[120] flex justify-end bg-black/70 backdrop-blur-sm">
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 260 }}
            className="w-full sm:max-w-lg bg-[#12121A] border-l border-white/10 h-full flex flex-col shadow-2xl"
          >
            {/* Header */}
            <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between gap-2 shrink-0 bg-[#161622]">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-white flex items-center gap-2 truncate">
                  <BookOpen className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="truncate">Estudo & Conferência</span>
                </h3>
                <p className="text-[11px] text-white/50 truncate">{contextLabel}</p>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-white/70 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 3 Tabs */}
            <div className="grid grid-cols-3 gap-1.5 p-2.5 border-b border-white/10 bg-black/30 shrink-0">
              <button
                onClick={() => setActiveTab('bible')}
                className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  activeTab === 'bible'
                    ? 'bg-amber-500 text-black font-extrabold'
                    : 'text-white/60 hover:text-white bg-white/5'
                }`}
              >
                <Search className="w-3.5 h-3.5" />
                <span>Bíblia</span>
              </button>
              <button
                onClick={() => setActiveTab('notes')}
                className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  activeTab === 'notes'
                    ? 'bg-[var(--theme-color)] text-white'
                    : 'text-white/60 hover:text-white bg-white/5'
                }`}
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Anotações</span>
              </button>
              <button
                onClick={() => setActiveTab('topics')}
                className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  activeTab === 'topics'
                    ? 'bg-cyan-500 text-black font-extrabold'
                    : 'text-white/60 hover:text-white bg-white/5'
                }`}
              >
                <ListTodo className="w-3.5 h-3.5" />
                <span>Tópicos ({topics.length})</span>
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {/* TAB 1: BÍBLIA PARA PESQUISA E LEITURA */}
              {activeTab === 'bible' && (
                <div className="space-y-3.5">
                  <form onSubmit={(e) => void handleBibleSearch(e)} className="flex gap-2">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Pesquisar palavra ou referência (ex: graça, João 3:16)..."
                        className="w-full bg-black/45 border border-white/15 rounded-xl py-2.5 pl-9 pr-3 text-xs text-white placeholder:text-white/35 outline-none focus:border-amber-400"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-3.5 py-2 rounded-xl bg-amber-500 text-black text-xs font-extrabold shrink-0"
                    >
                      Buscar
                    </button>
                  </form>

                  {/* Book / Chapter / Translation quick selectors */}
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={selectedBook}
                      onChange={(e) => {
                        const nextBook = e.target.value;
                        setSelectedBook(nextBook);
                        setSelectedChapter(1);
                        setSearchQuery('');
                        void loadChapter(nextBook, 1, translation);
                      }}
                      className="bg-black/45 border border-white/10 rounded-xl px-2.5 py-2 text-xs text-white outline-none"
                    >
                      {BIBLE_STRUCTURE.map((b) => (
                        <option key={b.book} value={b.book} className="bg-[#12121A]">
                          {b.book}
                        </option>
                      ))}
                    </select>

                    <select
                      value={selectedChapter}
                      onChange={(e) => {
                        const ch = Number(e.target.value);
                        setSelectedChapter(ch);
                        setSearchQuery('');
                        void loadChapter(selectedBook, ch, translation);
                      }}
                      className="bg-black/45 border border-white/10 rounded-xl px-2.5 py-2 text-xs text-white outline-none"
                    >
                      {Array.from({ length: currentBookMeta.chapters }, (_, i) => i + 1).map((ch) => (
                        <option key={ch} value={ch} className="bg-[#12121A]">
                          Cap. {ch}
                        </option>
                      ))}
                    </select>

                    <select
                      value={translation}
                      onChange={(e) => {
                        const nextTr = e.target.value;
                        setTranslation(nextTr);
                        if (searchQuery.trim()) {
                          void handleBibleSearch(undefined, searchQuery);
                        } else {
                          void loadChapter(selectedBook, selectedChapter, nextTr);
                        }
                      }}
                      className="bg-black/45 border border-white/10 rounded-xl px-2.5 py-2 text-xs font-bold text-amber-300 outline-none"
                    >
                      {BIBLE_TRANSLATIONS.map((tr) => (
                        <option key={tr.id} value={tr.id} className="bg-[#12121A]">
                          {tr.shortLabel}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-white/50 px-1">
                    <span className="font-bold text-amber-300/90">{bibleInfo}</span>
                    {bibleLoading && <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />}
                  </div>

                  <div className="space-y-2.5">
                    {verses.map((v) => {
                      const ref = `${v.book_name} ${v.chapter}:${v.verse}`;
                      return (
                        <div
                          key={`${ref}_${v.verse}`}
                          className="p-3 rounded-2xl bg-black/35 border border-white/10 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-amber-300">{ref}</span>
                            <div className="flex items-center gap-1.5">
                              <button
                                onClick={() => handleAppendVerseToNotes(v)}
                                className="px-2 py-0.5 rounded-lg bg-purple-500/20 hover:bg-purple-500/35 text-purple-200 text-[10px] font-bold"
                              >
                                + Anotar
                              </button>
                              {onSendVerseToChat && (
                                <button
                                  onClick={() => {
                                    onSendVerseToChat({
                                      reference: ref,
                                      text: v.text,
                                      version: translation.toUpperCase(),
                                    });
                                    onClose();
                                  }}
                                  className="px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[10px] font-bold"
                                >
                                  Enviar no Chat
                                </button>
                              )}
                            </div>
                          </div>
                          <p className="text-xs sm:text-sm text-white/90 leading-relaxed">{v.text}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 2: BLOCO DE NOTAS DA CONFERÊNCIA */}
              {activeTab === 'notes' && (
                <div className="space-y-3 flex flex-col h-full">
                  <input
                    type="text"
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    placeholder="Tema / Título da anotação..."
                    className="w-full bg-black/45 border border-white/15 rounded-xl px-3.5 py-2.5 text-sm font-bold text-white placeholder:text-white/35 outline-none focus:border-[var(--theme-color)]"
                  />
                  <textarea
                    rows={12}
                    value={noteBody}
                    onChange={(e) => setNoteBody(e.target.value)}
                    placeholder="Anote aqui os pontos da conferência, versículos citados, revelações e observações..."
                    className="w-full flex-1 min-h-[260px] bg-black/45 border border-white/15 rounded-2xl p-3.5 text-sm text-white/90 placeholder:text-white/30 outline-none focus:border-[var(--theme-color)] resize-y leading-relaxed"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="text-[10px] text-emerald-400/80 font-semibold">
                      Salvo automaticamente neste aparelho
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={handleCopyNote}
                        className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white flex items-center gap-1.5"
                      >
                        {copiedNote ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedNote ? 'Copiado' : 'Copiar'}
                      </button>
                      {onSendTextToChat && noteBody.trim() && (
                        <button
                          onClick={() => {
                            const formatted = `${noteTitle ? `📝 *${noteTitle}*\n\n` : ''}${noteBody.trim()}`;
                            onSendTextToChat(formatted);
                            onClose();
                          }}
                          className="px-3.5 py-2 rounded-xl bg-[var(--theme-color)] text-white text-xs font-bold flex items-center gap-1.5"
                        >
                          <Send className="w-3.5 h-3.5" /> Enviar no Chat
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: TÓPICOS DA CONFERÊNCIA */}
              {activeTab === 'topics' && (
                <div className="space-y-4">
                  <form onSubmit={handleAddTopic} className="flex gap-2">
                    <input
                      type="text"
                      value={newTopicInput}
                      onChange={(e) => setNewTopicInput(e.target.value)}
                      placeholder="Novo tópico ou palavra (ex: Fé, Romanos 8:28)..."
                      className="flex-1 bg-black/45 border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder:text-white/35 outline-none focus:border-cyan-400"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 rounded-xl bg-cyan-500 text-black text-xs font-extrabold flex items-center gap-1 shrink-0"
                    >
                      <Plus className="w-4 h-4" /> Adicionar
                    </button>
                  </form>

                  {topics.length === 0 ? (
                    <div className="p-6 rounded-2xl bg-black/30 border border-white/10 text-center space-y-2">
                      <Sparkles className="w-6 h-6 text-cyan-400 mx-auto" />
                      <p className="text-xs text-white/70 font-semibold">Nenhum tópico adicionado</p>
                      <p className="text-[11px] text-white/45">
                        Adicione tópicos da conferência acima para abrir rapidamente no Bloco de Notas ou pesquisar na Bíblia.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {topics.map((tp) => (
                        <div
                          key={tp.id}
                          className="p-3.5 rounded-2xl bg-black/35 border border-white/10 space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-bold text-white">{tp.title}</p>
                            <button
                              onClick={() => setTopics((prev) => prev.filter((x) => x.id !== tp.id))}
                              className="text-white/40 hover:text-red-400 p-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              onClick={() => handleTopicToNotes(tp.title)}
                              className="px-2.5 py-1 rounded-lg bg-[var(--theme-color)]/20 hover:bg-[var(--theme-color)]/35 border border-[var(--theme-color)]/30 text-white text-[11px] font-bold flex items-center gap-1"
                            >
                              <Edit3 className="w-3 h-3" /> Abrir nas Anotações
                            </button>
                            <button
                              onClick={() => handleTopicToBible(tp.title)}
                              className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-500/30 text-amber-200 text-[11px] font-bold flex items-center gap-1"
                            >
                              <Search className="w-3 h-3" /> Pesquisar na Bíblia
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
