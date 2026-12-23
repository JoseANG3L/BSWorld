import { useOverlayBack } from '../hooks/useOverlayBack';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { getForumPosts, createForumPost } from '../services/api';
import { useCatalogPages } from '../hooks/useCatalogPages';
import CreatorCard from '../components/CreatorCard';
import ForumPost from '../components/ForumPost';
import { MessageSquare, Plus, X, Image as ImageIcon, Tag, Vote, ChevronDown, Check, Trash2, Crown, Users, Search } from 'lucide-react';
import DataContainer from '../components/DataContainer';
import InfiniteScrollTrigger from '../components/InfiniteScrollTrigger';
import PageHeader from '../components/PageHeader';
import { useAuth } from '../context/AuthContext';
import AvatarRenderer from '../components/AvatarRenderer';
import { createPortal } from 'react-dom';
import { clsx } from 'clsx';
import Login from '../pages/Login';
import { InlinePlaceholder, PlaceholderGroup } from '../components/Placeholder';
import { CardSkeletonItems, PostSkeleton } from '../components/CardSkeleton';

const ForumSection = () => {
  const { user } = useAuth();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  useOverlayBack(showCreateModal, () => setShowCreateModal(false));

  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [loginInitialRegister, setLoginInitialRegister] = useState(false);
  
  // Campos de publicación
  const [postTitle, setPostTitle] = useState('');
  const [postContent, setPostContent] = useState('');
  const [postImageUrl, setPostImageUrl] = useState('');
  const [postCategory, setPostCategory] = useState('');
  const [showPollOptions, setShowPollOptions] = useState(false);
  const [pollOptions, setPollOptions] = useState(['', '']);
  const [showPostCategoryDropdown, setShowPostCategoryDropdown] = useState(false);
  const [imagePreview, setImagePreview] = useState('');
  const [imageError, setImageError] = useState(false);

  const postCategoryDropdownRef = useRef(null);

  const categories = [
    'General', 'Ayuda', 'Discusión', 'Anuncios', 'Proyectos', 'Off-topic'
  ];

  const loadPosts = async () => {
    try {
      const data = await getForumPosts();
      setPosts(data);
    } catch (error) {
      console.error("Error cargando posts:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPosts();
  }, []);

  // Preparar posts para DataContainer - agregar campo combinado para búsqueda
  const postsWithSearchKey = posts.map(post => ({
    ...post,
    searchContent: `${post.title || ''} ${post.content || ''}`.toLowerCase()
  }));

  const renderForumPost = (post) => (
    <ForumPost post={post} onPostMutated={loadPosts} />
  );

  // Previsualización de imagen
  useEffect(() => {
    if (postImageUrl.trim()) {
      setImagePreview(postImageUrl);
      setImageError(false);
    } else {
      setImagePreview('');
      setImageError(false);
    }
  }, [postImageUrl]);

  // Cierre de menús al dar clic afuera
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (postCategoryDropdownRef.current && !postCategoryDropdownRef.current.contains(event.target)) {
        setShowPostCategoryDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleCreateClick = () => {
    if (!user) {
      setLoginInitialRegister(false);
      setIsLoginOpen(true);
      return;
    }
    setShowCreateModal(true);
  };

  const handleAddPollOption = () => {
    setPollOptions([...pollOptions, '']);
  };

  const handleRemovePollOption = (index) => {
    setPollOptions(pollOptions.filter((_, i) => i !== index));
  };

  const handlePollOptionChange = (index, value) => {
    const newOptions = [...pollOptions];
    newOptions[index] = value;
    setPollOptions(newOptions);
  };

  const handleCreatePost = async (e) => {
    e.preventDefault();
    if (!postContent.trim()) return;
    if (!user?.id) {
      setLoginInitialRegister(false);
      setIsLoginOpen(true);
      return;
    }
    
    setSubmitting(true);
    try {
      const pollData = showPollOptions && pollOptions.filter(opt => opt.trim()).length >= 2 
        ? { options: pollOptions.filter(opt => opt.trim()), votes: pollOptions.filter(opt => opt.trim()).map(() => 0) }
        : null;
      
      await createForumPost(
        user.id, 
        postContent, 
        null, 
        postImageUrl.trim() || null, 
        postCategory.trim() || null, 
        pollData,
        postTitle.trim() || null
      );
      
      // Reset form
      setPostTitle('');
      setPostContent('');
      setPostImageUrl('');
      setPostCategory('');
      setShowPollOptions(false);
      setPollOptions(['', '']);
      setShowCreateModal(false);
      await loadPosts();
    } catch (error) {
      console.error("Error creando post:", error);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between mb-1">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Foro de la Comunidad</h2>
          <p className="text-sm text-gray-600 dark:text-gray-400">Comparte tus ideas, discute con otros miembros y mantente al día con las novedades de la comunidad</p>
        </div>
        <button
          onClick={handleCreateClick}
          className="flex items-center gap-2 px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg transition-colors text-sm font-semibold"
        >
          <Plus size={16} />
          Crear
        </button>
      </div>

      {loading ? (
        <PlaceholderGroup label="Cargando publicaciones" className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map(index => <PostSkeleton key={index} />)}
        </PlaceholderGroup>
      ) : posts.length > 0 ? (
        <DataContainer
          title="Foro de la Comunidad"
          icon={MessageSquare}
          gradientClass="from-blue-500 to-purple-500"
          items={postsWithSearchKey}
          searchKey="searchContent"
          dateKey="created_at"
          renderItem={renderForumPost}
          enableTypeFilter={true}
          typeKey="category"
          customTypes={categories}
          layout="forum-columns"
          customSortOptions={[
            { val: 'recientes', label: 'Más Recientes' },
            { val: 'antiguos', label: 'Más Antiguos' },
            { val: 'mas_likes', label: 'Más Likes' }
          ]}
          searchPlaceholder="Buscar en el foro..."
          showHeader={false}
        />
      ) : (
        <div className="flex flex-col items-center justify-center py-12 gap-3 text-center">
          <MessageSquare size={48} className="text-gray-300 dark:text-gray-600" />
          <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
            Aún no hay publicaciones en el foro
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-500">
            ¡Sé el primero en compartir algo con la comunidad!
          </p>
        </div>
      )}

      {/* MODAL PARA CREAR PUBLICACIÓN */}
      {showCreateModal && createPortal(
        <div
          className="fixed inset-0 z-[99999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 md:p-4 overflow-y-auto"
          onClick={() => setShowCreateModal(false)}
        >
          <div
            className="bg-white dark:bg-[#1e1e1e] rounded-2xl w-full max-w-xl border border-gray-200 dark:border-gray-800 shadow-2xl overflow-hidden flex flex-col animate-fade-in-up"
            style={{ animationDuration: '200ms' }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* HEADER DEL MODAL */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-gray-800/80">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-primary-50 dark:bg-primary-950/40 text-primary-600 dark:text-primary-400 flex items-center justify-center">
                  <MessageSquare size={16} strokeWidth={2.5} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-gray-900 dark:text-white leading-tight">Crear Publicación</h3>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400">Comparte novedades con la comunidad</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-2 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreatePost} className="p-5 flex flex-col gap-4">
              {/* CABECERA DE USUARIO Y SELECTOR DE CATEGORÍA */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full overflow-hidden shrink-0 bg-gray-200 dark:bg-[#1D1F23] border border-gray-200 dark:border-gray-700 shadow-sm">
                    <AvatarRenderer avatar={user?.avatar} name={user?.username} userId={user?.id} />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-gray-900 dark:text-white block">
                      {user?.username || 'Usuario'}
                    </span>
                    <span className="text-[10px] text-gray-400 font-medium">Publicando ahora</span>
                  </div>
                </div>

                {/* Selector de Categoría Flotante */}
                <div className="relative" ref={postCategoryDropdownRef}>
                  <button
                    type="button"
                    onClick={() => setShowPostCategoryDropdown(!showPostCategoryDropdown)}
                    className={clsx(
                      "h-8 px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm",
                      postCategory 
                        ? "bg-primary-50 dark:bg-primary-950/30 border-primary-300 dark:border-primary-800 text-primary-600 dark:text-primary-400" 
                        : "bg-gray-50 dark:bg-[#1D1F23] border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:border-gray-400"
                    )}
                  >
                    <Tag size={12} />
                    <span>{postCategory || 'Categoría'}</span>
                    <ChevronDown size={12} className={clsx("transition-transform duration-200", showPostCategoryDropdown && "rotate-180")} />
                  </button>

                  {showPostCategoryDropdown && (
                    <div className="absolute top-full right-0 mt-1.5 w-40 bg-white dark:bg-[#1D1F23] border border-gray-200 dark:border-0 rounded-xl shadow-xl z-50 p-1 animate-scale-up">
                      {categories.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            setPostCategory(cat);
                            setShowPostCategoryDropdown(false);
                          }}
                          className={clsx(
                            "w-full px-3 py-1.5 text-left text-xs font-semibold rounded-lg transition-colors flex items-center justify-between",
                            postCategory === cat 
                              ? "bg-primary-50 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400" 
                              : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
                          )}
                        >
                          <span>{cat}</span>
                          {postCategory === cat && <Check size={12} strokeWidth={3} />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* INPUT DE TÍTULO */}
              <input
                type="text"
                placeholder="Título de la publicación (opcional)"
                value={postTitle}
                onChange={(e) => setPostTitle(e.target.value)}
                className="w-full p-3.5 text-sm bg-gray-50/50 dark:bg-[#16181B] border border-gray-200 dark:border-gray-800 rounded-2xl outline-none dark:text-white transition-all placeholder:text-gray-400 font-semibold"
              />

              {/* TEXTAREA PRINCIPAL */}
              <textarea
                placeholder="¿Qué tienes en mente para compartir hoy con la comunidad?"
                value={postContent}
                onChange={(e) => setPostContent(e.target.value)}
                className="w-full p-3.5 text-sm bg-gray-50/50 dark:bg-[#16181B] border border-gray-200 dark:border-gray-800 rounded-2xl outline-none dark:text-white resize-none transition-all placeholder:text-gray-400 min-h-[110px]"
                rows={4}
                required
                autoFocus
              />

              {/* PREVIEW DE IMAGEN CON RATIO 16/9 */}
              {imagePreview && (
                <div className="relative w-full aspect-video rounded-2xl overflow-hidden border border-gray-200 dark:border-gray-800 bg-gray-100 dark:bg-[#16181B] shadow-sm">
                  <img 
                    src={imagePreview} 
                    alt="Previsualización" 
                    className="w-full h-full object-cover"
                    onError={() => setImageError(true)}
                    onLoad={() => setImageError(false)}
                  />
                  {imageError && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-900/80 text-white gap-1">
                      <ImageIcon size={24} className="opacity-60" />
                      <span className="text-xs font-medium">No se pudo cargar la imagen</span>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setPostImageUrl('');
                      setImagePreview('');
                      setImageError(false);
                    }}
                    className="absolute top-2.5 right-2.5 p-1.5 bg-black/60 hover:bg-black/80 text-white rounded-full transition-colors shadow-md"
                    title="Quitar imagen"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}

              {/* CREADOR DE ENCUESTA */}
              {showPollOptions && (
                <div className="bg-gray-50/70 dark:bg-[#16181B] rounded-2xl p-4 border border-gray-200 dark:border-gray-800 space-y-2.5 animate-fade-in-up">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                      <Vote size={14} className="text-primary-500" /> Opciones de Encuesta
                    </span>
                    <span className="text-[10px] text-gray-400 font-semibold">{pollOptions.length} de 5</span>
                  </div>

                  <div className="space-y-2">
                    {pollOptions.map((option, index) => (
                      <div key={index} className="flex gap-2 items-center">
                        <div className="relative flex-1">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-400">
                            {index + 1}
                          </span>
                          <input
                            type="text"
                            placeholder={`Opción ${index + 1}`}
                            value={option}
                            onChange={(e) => handlePollOptionChange(index, e.target.value)}
                            className="w-full pl-7 pr-3 py-2 text-xs bg-white dark:bg-[#1D1F23] border border-gray-200 dark:border-gray-700 rounded-xl outline-none dark:text-white"
                          />
                        </div>
                        {pollOptions.length > 2 && (
                          <button
                            type="button"
                            onClick={() => handleRemovePollOption(index)}
                            className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 rounded-xl transition-colors"
                            title="Eliminar opción"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  {pollOptions.length < 5 && (
                    <button
                      type="button"
                      onClick={handleAddPollOption}
                      className="text-xs font-bold text-primary-600 dark:text-primary-400 hover:underline flex items-center gap-1 pt-1"
                    >
                      <Plus size={14} /> Añadir otra opción
                    </button>
                  )}
                </div>
              )}

              {/* BARRA DE ACCESORIOS Y ADJUNTOS */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-gray-100 dark:border-gray-800">
                <div className="flex items-center gap-1.5">
                  {/* Input URL Imagen */}
                  <div className="relative flex-1 sm:w-64">
                    <ImageIcon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="url"
                      placeholder="URL de imagen..."
                      value={postImageUrl}
                      onChange={(e) => setPostImageUrl(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 h-9 text-xs bg-gray-50 dark:bg-[#1D1F23] border border-gray-200 dark:border-gray-700 rounded-xl outline-none dark:text-white transition-all"
                    />
                  </div>

                  {/* Toggle Encuesta */}
                  <button
                    type="button"
                    onClick={() => setShowPollOptions(!showPollOptions)}
                    className={clsx(
                      "h-9 px-3 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 border shrink-0",
                      showPollOptions 
                        ? "bg-primary-50 dark:bg-primary-950/30 text-primary-600 dark:text-primary-400 border-primary-200 dark:border-primary-800" 
                        : "bg-white dark:bg-[#1D1F23] text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:bg-gray-50"
                    )}
                    title="Adjuntar encuesta"
                  >
                    <Vote size={14} />
                    <span className="hidden sm:inline">Encuesta</span>
                  </button>
                </div>

                {/* BOTONES DE ACCIÓN */}
                <div className="flex items-center gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="px-4 py-2 text-xs font-bold text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || !postContent.trim()}
                    className={clsx(
                      "px-5 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 shadow-sm",
                      submitting || !postContent.trim()
                        ? "bg-gray-200 dark:bg-gray-800 text-gray-400 cursor-not-allowed"
                        : "bg-primary-600 hover:bg-primary-700 text-white"
                    )}
                  >
                    {submitting ? <InlinePlaceholder size={14} /> : <Plus size={14} strokeWidth={3} />}
                    <span>Publicar</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL LOGIN / REGISTRO */}
      <Login 
        isOpen={isLoginOpen} 
        onClose={() => setIsLoginOpen(false)} 
        initialRegister={loginInitialRegister} 
      />
    </div>
  );
};

const UsersSection = () => {
  const [busqueda, setBusqueda] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setSearch(busqueda.trim()), 250);
    return () => clearTimeout(timer);
  }, [busqueda]);
  const options = useMemo(() => ({ users: true, title: search }), [search]);
  const pageSize = 12;
  const { items, total, nextOffset, loading, error, placeholderCount, loadMore } = useCatalogPages(options, 'community-users', pageSize);
  const skeletonCount = items.length ? Math.min(pageSize, Math.max(0, total - nextOffset)) : (placeholderCount ?? 0);

  return (
    <div className="flex flex-col gap-4">
      {/* Título y subtítulo */}
      <div className="mb-2">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Miembros de la Comunidad</h2>
        <p className="text-sm text-gray-600 dark:text-gray-400">Descubre a los creadores, desarrolladores y miembros que hacen parte de BSWorld</p>
      </div>

      {/* Búsqueda de usuarios */}
      <div className="relative w-full">
        <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input 
          type="text" 
          placeholder="Buscar usuarios..." 
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 h-10 rounded-xl bg-white dark:bg-[#1D1F23] border border-gray-300 dark:border-transparent text-gray-700 dark:text-gray-200 outline-none transition-all text-sm"
        />
      </div>
      
      {/* Grid de usuarios */}
      {items.length > 0 || loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3 md:gap-4">
          {items.map((user) => (
            <CreatorCard
              key={user.id}
              userId={user.id}
              username={user.username}
              avatar={user.avatar}
              role={user.role}
            />
          ))}
          {loading && skeletonCount > 0 && <CardSkeletonItems users count={skeletonCount} />}
        </div>
      ) : !error && (
        <div className="flex flex-col items-center justify-center py-12 gap-3 text-center">
          <Users size={48} className="text-gray-300 dark:text-gray-600" />
          <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
            No se encontraron usuarios
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-500">
            Intenta con otro término de búsqueda
          </p>
        </div>
      )}
      {error && (
        <button type="button" onClick={loadMore} className="self-center rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-700">
          Reintentar
        </button>
      )}
      <InfiniteScrollTrigger enabled={!loading && !error && nextOffset < total}
        onLoadMore={loadMore} cursor={`${search}:${nextOffset}`} />
    </div>
  );
};

const Comunidad = () => {
  const [activeTab, setActiveTab] = useState('foro'); // 'usuarios' | 'foro'

  return (
    <div className="flex flex-col p-2 md:p-4 animate-fade-in-up" style={{ animationDuration: '200ms' }}>
      {/* Header con Tabs */}
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:mb-5">
        <PageHeader
          title="Comunidad"
          icon={Crown}
          gradientClass="from-yellow-600 to-orange-500"
          className="shrink-0"
        />

        {/* Tabs */}
        <div className="flex w-full border-b border-gray-200 dark:border-gray-700 md:w-auto">
        <button
          onClick={() => setActiveTab('foro')}
          className={clsx(
            "flex-1 md:flex-none pb-3 px-2 md:px-14 text-sm font-semibold transition-all duration-200 flex items-center justify-center gap-2",
            activeTab === 'foro'
              ? "text-primary-600 dark:text-primary-400 border-b-2 border-primary-600 dark:border-primary-400"
              : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white border-b-2 border-transparent"
          )}
        >
          <MessageSquare size={16} />
          Foro
        </button>
        <button
          onClick={() => setActiveTab('usuarios')}
          className={clsx(
            "flex-1 md:flex-none pb-3 px-2 md:px-14 text-sm font-semibold transition-all duration-200 flex items-center justify-center gap-2",
            activeTab === 'usuarios'
              ? "text-primary-600 dark:text-primary-400 border-b-2 border-primary-600 dark:border-primary-400"
              : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white border-b-2 border-transparent"
          )}
        >
          <Users size={16} />
          Usuarios
        </button>
      </div>
      </div>

      {/* Contenido según tab activo */}
      {activeTab === 'usuarios' ? (
        <UsersSection />
      ) : (
        <ForumSection />
      )}
    </div>
  );
};

export default Comunidad;
