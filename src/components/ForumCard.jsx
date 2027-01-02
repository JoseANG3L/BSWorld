import { Link } from 'react-router-dom';
import { getTypeFilterProps } from '../config/filterIcons';
import { useToast } from '../hooks/useToast';
import AvatarRenderer from './AvatarRenderer';
import FollowButton from './FollowButton';
import { ForumActions, ForumDate, ForumImage, ForumMetrics } from './ForumPost';
import { Placeholder } from './Placeholder';

const topicClass = 'flex min-w-0 flex-col gap-2 py-4 first:pt-0';
const headerClass = 'flex min-h-7 min-w-0 items-center gap-1.5 text-xs min-[420px]:gap-2';
const footerClass = 'flex flex-wrap items-center gap-1.5 text-xs font-semibold tabular-nums text-gray-800 min-[420px]:gap-2 dark:text-gray-100';

export default function ForumCard({ post, onChange, onDelete }) {
  const { showToast } = useToast();
  const path = '/foro/' + post.id;
  const title = post.title || post.content.slice(0, 90);
  const excerpt = post.title ? post.content : post.content.slice(90);
  const { username, avatar } = post.users || {};
  const { icon: CategoryIcon } = getTypeFilterProps(post.category);

  const share = async (copyOnly = false) => {
    const url = new URL(path, window.location.origin).href;
    try {
      if (!copyOnly && navigator.share) {
        await navigator.share({ title, url });
      } else {
        await navigator.clipboard.writeText(url);
        showToast('Enlace copiado al portapapeles.', 'success');
      }
    } catch (error) {
      if (error?.name !== 'AbortError') showToast('No se pudo compartir el enlace.', 'error');
    }
  };

  return (
    <article className={topicClass}>
      <header className={headerClass}>
        <Link to={username ? '/u/' + encodeURIComponent(username) : path}
          className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-gray-800 hover:underline dark:text-gray-200">
          <span className="h-6 w-6 shrink-0 rounded-full"><AvatarRenderer avatar={avatar} name={username} /></span>
          <span className="truncate" translate="no">{username || 'Usuario'}</span>
        </Link>
        {post.category && (
          <span title={post.category} className="inline-flex shrink-0 items-center gap-1 text-gray-600 dark:text-gray-300">
            <CategoryIcon size={15} aria-hidden="true" className="text-primary-600 dark:text-primary-400" />
            <span className="max-sm:sr-only">{post.category}</span>
          </span>
        )}
        <span aria-hidden="true" className="text-gray-400">·</span>
        <span className="shrink-0"><ForumDate post={post} relative /></span>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          {username && post.user_id && <FollowButton targetUserId={post.user_id} targetName={username} size="sm" pill />}
          <ForumActions post={post} onChange={onChange} onDelete={onDelete} onCopyLink={() => share(true)} />
        </div>
      </header>
      <Link to={path} className="flex min-w-0 flex-col gap-2 rounded-xl [overflow-wrap:anywhere] focus-visible:outline-primary-500">
        <h2 className="line-clamp-3 text-lg font-bold leading-6 text-gray-900 dark:text-gray-100">{title}</h2>
        <ForumImage key={post.image_url} src={post.image_url} preview fallback={excerpt && (
          <p className="line-clamp-4 whitespace-pre-line text-sm leading-relaxed text-gray-600 dark:text-gray-300">
            {excerpt}
          </p>
        )} />
      </Link>
      <footer className={footerClass}>
        <ForumMetrics post={post} onChange={onChange} onShare={() => share()} />
      </footer>
    </article>
  );
}

export function ForumCardSkeleton() {
  return (
    <div className={topicClass} aria-hidden="true">
      <div className={headerClass}>
        <Placeholder className="h-6 w-6 rounded-full" />
        <Placeholder className="h-3 w-24 rounded" />
        <Placeholder className="h-2.5 w-12 rounded" />
        <Placeholder className="ml-auto h-6 w-16 rounded-full" />
        <Placeholder className="h-1 w-4 rounded" />
      </div>
      <div className="flex h-6 items-center"><Placeholder className="h-4 w-3/4 rounded" /></div>
      <div className="flex h-[46px] flex-col justify-around">
        <Placeholder className="h-3 w-full rounded" />
        <Placeholder className="h-3 w-2/3 rounded" />
      </div>
      <div className={footerClass}>
        {[0, 1, 2].map(index => <Placeholder key={index} className="h-8 w-14 rounded-full" />)}
        <Placeholder className="h-8 w-9 rounded-full min-[380px]:w-24" />
      </div>
    </div>
  );
}
