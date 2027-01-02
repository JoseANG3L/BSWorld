import { useToast } from './useToast';

export function useShareForumPost(post) {
  const { showToast } = useToast();
  const path = '/foro/' + post.id;
  const title = post.title || post.content.slice(0, 90);
  return async (copyOnly = false) => {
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
}
