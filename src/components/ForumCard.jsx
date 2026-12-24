import { Link } from 'react-router-dom';
import ForumPost, { ForumImage } from './ForumPost';

export default function ForumCard({ post, onChange, onDelete }) {
  const title = post.title || post.content.slice(0, 90);
  return (
    <ForumPost post={post} onChange={onChange} onDelete={onDelete}>
      <Link to={'/foro/' + post.id} className="group flex flex-1 items-start gap-3 rounded-lg focus-visible:outline-primary-500">
        <div className="min-w-0 flex-1 space-y-1.5 [overflow-wrap:anywhere]">
          <h2 className="line-clamp-2 text-base font-bold leading-snug transition-colors group-hover:text-primary-600 dark:group-hover:text-primary-400">
            {title}
          </h2>
          {(post.title || post.content.length > 90) && (
            <p className="line-clamp-2 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
              {post.title ? post.content : post.content.slice(90)}
            </p>
          )}
        </div>
        <ForumImage src={post.image_url} thumbnail />
      </Link>
    </ForumPost>
  );
}
