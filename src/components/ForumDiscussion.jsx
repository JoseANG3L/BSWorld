import { useEffect, useState } from 'react';
import { CalendarClock, ChevronDown, ChevronUp, History, SendHorizontal, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useOpenLogin } from '../context/LoginDialogContext';
import { useShareForumPost } from '../hooks/useShareForumPost';
import { useToast } from '../hooks/useToast';
import { saveForumPost } from '../services/forum';
import FilterDropdown from './FilterDropdown';
import { ForumList, ForumSearch } from './ForumSection';
import { ForumByline, ForumMetrics } from './ForumPost';
import RichText from './RichText';
import { InlinePlaceholder } from './Placeholder';

const orders = [
  { id: 'recientes', label: 'Más recientes', shortLabel: 'Recientes', icon: CalendarClock },
  { id: 'antiguos', label: 'Más antiguos', shortLabel: 'Antiguos', icon: History },
];

function ReplyComposer({ parentId, inputRef, onSent, onCancel }) {
  const { user } = useAuth();
  const openLogin = useOpenLogin();
  const { showToast } = useToast();
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const prompt = onCancel ? 'Escribe una respuesta…' : 'Únete a la conversación';
  const field = 'field-group flex min-w-0 items-end rounded-3xl border border-gray-300 bg-white px-1.5 text-sm transition-colors dark:border-transparent dark:bg-[#222529]';

  const send = async event => {
    event.preventDefault();
    if (!reply.trim() || sending) return;
    setSending(true);
    setError('');
    try {
      await saveForumPost({ userId: user.id, content: reply, parentId });
      setReply('');
      onSent();
      showToast('Respuesta publicada.', 'success');
    } catch {
      setError('No se pudo publicar. Conservamos tu texto para que vuelvas a intentarlo.');
    } finally {
      setSending(false);
    }
  };

  if (!user) return (
    <button type="button" ref={inputRef} onClick={() => openLogin()} aria-label="Inicia sesión para responder"
      className={field + ' min-h-11 w-full !items-center !px-4 text-gray-500 hover:border-primary-500 dark:text-gray-400'}>
      {prompt}
    </button>
  );

  return (
    <form onSubmit={send} className="min-w-0">
      <div className={field}>
        <textarea ref={inputRef} autoFocus={Boolean(onCancel)} required maxLength={5000} rows={1} placeholder={prompt}
          aria-label="Tu respuesta" value={reply} onChange={event => setReply(event.target.value)} disabled={sending}
          className="max-h-56 min-h-11 min-w-0 flex-1 resize-none bg-transparent py-3 pl-2.5 pr-1 leading-5 outline-none [field-sizing:content]" />
        {onCancel && <button type="button" onClick={onCancel} disabled={sending} aria-label="Cancelar respuesta"
          className="grid h-11 w-8 shrink-0 place-items-center text-gray-500 hover:text-red-500 dark:text-gray-400">
          <X size={18} />
        </button>}
        <button type="submit" disabled={!reply.trim() || sending} aria-label="Publicar respuesta"
          className="grid h-11 w-9 shrink-0 place-items-center text-primary-600 hover:text-primary-700 disabled:opacity-50 dark:text-primary-400">
          {sending ? <InlinePlaceholder size={16} /> : <SendHorizontal size={19} />}
        </button>
      </div>
      {error && <p role="alert" className="mt-1 text-sm text-red-600 dark:text-red-400">{error}</p>}
    </form>
  );
}

function ForumReply({ post, onDelete, onChange, authorId, depth }) {
  const { user } = useAuth();
  const openLogin = useOpenLogin();
  const share = useShareForumPost(post);
  const [writing, setWriting] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [revision, setRevision] = useState(0);
  const count = post.replies_count;
  const Toggle = expanded ? ChevronUp : ChevronDown;
  const indent = depth < 3 ? 'ml-4 border-l border-gray-200 pl-2 dark:border-gray-700 sm:pl-6' : '';

  return (
    <article className="min-w-0 text-sm">
      <ForumByline post={post} onChange={onChange} onDelete={onDelete} onCopyLink={() => share(true)} authorId={authorId} />
      <div className="ml-4 border-l border-gray-200 pl-6 dark:border-gray-700 sm:pl-7">
        <div className="whitespace-pre-wrap pt-1 leading-relaxed text-gray-800 [overflow-wrap:anywhere] dark:text-gray-200">
          <RichText text={post.content} />
        </div>
        <div className="-ml-2.5 mt-1 flex flex-wrap items-center gap-1 text-xs font-semibold text-gray-600 dark:text-gray-400">
          <ForumMetrics post={post} onChange={onChange} onReply={() => user ? setWriting(true) : openLogin()} />
        </div>
      </div>
      {writing && <div className="mb-2 mt-1 sm:pl-10">
        <ReplyComposer parentId={post.id} onCancel={() => setWriting(false)} onSent={() => {
          setWriting(false);
          setExpanded(true);
          setRevision(n => n + 1);
          onChange({ replies_count: count + 1 });
        }} />
      </div>}
      {count > 0 && (
        <div className={indent}>
          {expanded && <div className="pt-3">
            <ForumList key={revision} parentId={post.id} userId={user?.id} sort="recientes"
              itemComponent={ForumReply} itemProps={{ authorId, depth: depth + 1 }}
              onDelete={() => onChange({ replies_count: Math.max(0, count - 1) })} />
          </div>}
          <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}
            className="inline-flex min-h-8 items-center gap-1.5 text-xs font-semibold text-primary-600 hover:underline dark:text-primary-400">
            <Toggle size={15} aria-hidden="true" />
            {expanded ? 'Ocultar respuestas' : count === 1 ? 'Ver 1 respuesta' : `Ver ${count} respuestas`}
          </button>
        </div>
      )}
    </article>
  );
}

export default function ForumDiscussion({ post, inputRef, onCountChange }) {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('recientes');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  function onSent() {
    setSearch('');
    setQuery('');
    setSort('recientes');
    setRevision(n => n + 1);
    onCountChange(1);
  }

  return (
    <section aria-label="Comentarios del tema" className="min-w-0 space-y-5">
      <ReplyComposer parentId={post.id} inputRef={inputRef} onSent={onSent} />
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <span className="hidden text-sm text-gray-600 dark:text-gray-400 sm:block">Ordenar por</span>
        <div className="w-36 shrink-0 max-[399px]:w-16 max-[399px]:[&_button[aria-expanded]>span]:sr-only">
          <FilterDropdown label="Ordenar comentarios" options={orders} value={sort} onChange={setSort} align="left" />
        </div>
        <div className="flex min-w-0 flex-1 sm:max-w-64">
          <ForumSearch label="Buscar comentarios" value={search} onChange={setSearch} maxLength={120} />
        </div>
      </div>
      <ForumList key={JSON.stringify([revision, query, sort])} parentId={post.id} userId={user?.id}
        sort={sort} search={query} itemComponent={ForumReply} itemProps={{ authorId: post.user_id, depth: 0 }} onDelete={() => onCountChange(-1)} />
    </section>
  );
}
