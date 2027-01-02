import { useVisitState } from '../hooks/useVisitState';
import { catalogStamp, isCatalogCurrent } from '../services/catalog';
import React, { useState, useEffect, useCallback } from 'react';
import { LayoutDashboard, FileBox, Users, Download, Heart, Wrench, UserRound, Map, Gamepad2, Boxes, Package, Flag, Server } from 'lucide-react';
import { supabase } from '../services/supabaseClient';
import { deleteContent, getAdminContent } from '../services/api';
import ContentTable from '../components/ContentTable';
import { PageSkeleton } from '../components/LoadingSkeletons';
import { getPublishedContentStats } from '../utils/publishedContentStats';
import { getTotalDownloads } from '../utils/downloadCount';
import AdminReports from '../components/AdminReports';
import ContentTabs from '../components/ContentTabs';
import PageHeader from '../components/PageHeader';
import { getPendingReportCount } from '../services/reports';

const ServerSuggestions = React.lazy(() => import('../components/ServerSuggestions'));

const AdminContent = () => {
  const [content, setContent] = useVisitState('content', []);
  const [stats, setStats] = useVisitState('stats', { published: 0, publishedTypes: {}, users: 0, downloads: 0, likes: 0, comments: 0 });
  const [savedVersion, setSavedVersion] = useVisitState('adminVersion', null);
  const [loading, setLoading] = useState(!isCatalogCurrent(savedVersion));

  const loadDashboard = useCallback(async () => {
    const version = catalogStamp();
    try {
      const [contentData, users, likes, comments] = await Promise.all([
        getAdminContent(),
        supabase.from('users').select('id', { count: 'exact', head: true }),
        supabase.from('likes').select('*', { count: 'exact', head: true }),
        supabase.from('comments').select('*', { count: 'exact', head: true })
      ]);
      if (users.error) throw users.error;

      const publishedStats = getPublishedContentStats(contentData);
      const totalDownloads = contentData.reduce((sum, item) => sum + getTotalDownloads(item.descargas), 0);

      setContent(contentData);
      setStats({
        published: publishedStats.total,
        publishedTypes: publishedStats.byType,
        users: users.count || 0,
        downloads: totalDownloads,
        likes: likes.count || 0,
        comments: comments.count || 0
      });
      setSavedVersion(version);
    } catch (error) {
      console.error("Error cargando panel:", error);
    } finally {
      setLoading(false);
    }
  }, [setContent, setStats, setSavedVersion]);

  useEffect(() => {
    if (!isCatalogCurrent(savedVersion)) loadDashboard();
  }, [savedVersion, loadDashboard]);

  const handleDelete = async (id) => {
    if (window.confirm("¿Estás seguro de eliminar este contenido? Esta acción no se puede deshacer.")) {
      try {
        await deleteContent(id);
        await loadDashboard();
      } catch {
        alert("Error al eliminar el contenido.");
      }
    }
  };

  if (loading) return <PageSkeleton variant="table" />;

  return (
    <>
      {/* TABLA DE CONTENIDO */}
      <ContentTable
        data={content}
        loading={loading}
        title="Panel Admin"
        icon={LayoutDashboard}
        gradientClass="from-blue-500 to-indigo-600"
        showHeaderTitle={false}
        showNewButton={false}
        headerStats={[
          { icon: FileBox, label: 'Publicado', value: stats.published, iconColor: 'text-blue-600 dark:text-blue-400', iconBgClass: 'bg-blue-50 dark:bg-blue-950/40' },
          { icon: Wrench, label: 'Complementos', value: stats.publishedTypes.complemento || 0, iconColor: 'text-indigo-600 dark:text-indigo-400', iconBgClass: 'bg-indigo-50 dark:bg-indigo-950/40', group: 'type' },
          { icon: UserRound, label: 'Personajes', value: stats.publishedTypes.personaje || 0, iconColor: 'text-purple-600 dark:text-purple-400', iconBgClass: 'bg-purple-50 dark:bg-purple-950/40', group: 'type' },
          { icon: Map, label: 'Mapas', value: stats.publishedTypes.mapa || 0, iconColor: 'text-emerald-600 dark:text-emerald-400', iconBgClass: 'bg-emerald-50 dark:bg-emerald-950/40', group: 'type' },
          { icon: Gamepad2, label: 'Minijuegos', value: stats.publishedTypes.minijuego || 0, iconColor: 'text-amber-600 dark:text-amber-400', iconBgClass: 'bg-amber-50 dark:bg-amber-950/40', group: 'type' },
          { icon: Boxes, label: 'Modpacks', value: stats.publishedTypes.modpack || 0, iconColor: 'text-red-600 dark:text-red-400', iconBgClass: 'bg-red-50 dark:bg-red-950/40', group: 'type' },
          { icon: Package, label: 'Paquetes', value: stats.publishedTypes.paquete || 0, iconColor: 'text-cyan-600 dark:text-cyan-400', iconBgClass: 'bg-cyan-50 dark:bg-cyan-950/40', group: 'type' },
          { icon: Users, label: 'Usuarios', value: stats.users, iconColor: 'text-purple-600 dark:text-purple-400', iconBgClass: 'bg-purple-50 dark:bg-purple-950/40' },
          { icon: Heart, label: 'Likes', value: stats.likes, iconColor: 'text-red-600 dark:text-red-400', iconBgClass: 'bg-red-50 dark:bg-red-950/40' },
          { icon: Download, label: 'Descargas', value: stats.downloads, iconColor: 'text-emerald-600 dark:text-emerald-400', iconBgClass: 'bg-emerald-50 dark:bg-emerald-950/40' }
        ]}
        columns={{
          image: true,
          title: true,
          category: true,
          creator: true,
          aporte: true,
          visibility: true,
          date: true,
          views: true,
          likes: true,
          comments: true,
          status: true,
          downloads: true,
          actions: true
        }}
        actions={{
          view: true,
          edit: true,
          delete: true,
        }}
        onDelete={handleDelete}
        adminMode={true}
        onBulkUpdate={loadDashboard}
        mobileCardLayout
        mobileBulkActionsMenu
      />
    </>
  );
};

const AdminPanel = () => {
  const [section, setSection] = useVisitState('admin-section', 'mods');
  const [pendingCount, setPendingCount] = useState(null);
  const [revision, setRevision] = useState(0);
  const refreshCount = useCallback(() => setRevision(value => value + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    getPendingReportCount(controller.signal).then(count => {
      if (!controller.signal.aborted) setPendingCount(count);
    }).catch(error => {
      if (!controller.signal.aborted) {
        console.error('Error consultando reportes pendientes:', error);
        setPendingCount(undefined);
      }
    });
    return () => controller.abort();
  }, [revision, section]);

  return (
    <>
      <div className="space-y-3 px-2 pt-2 md:px-4 md:pt-4">
        <PageHeader title="Panel Admin" icon={LayoutDashboard} gradientClass="from-blue-500 to-indigo-600" />
        <ContentTabs tabs={[{ id: 'mods', label: 'Mods', icon: FileBox }, { id: 'reports', label: 'Reportes', icon: Flag, count: pendingCount }, { id: 'servers', label: 'Servidores', icon: Server }]}
          active={section} onChange={setSection} label="Secciones del panel de administración" idPrefix="admin-tab" panelId="admin-panel-content" />
      </div>
      <div id="admin-panel-content" role="tabpanel" aria-labelledby={`admin-tab-${section}`}>
        {section === 'servers'
          ? <React.Suspense fallback={<PageSkeleton />}><ServerSuggestions /></React.Suspense>
          : section === 'reports' ? <AdminReports onReviewed={refreshCount} /> : <AdminContent />}
      </div>
    </>
  );
};

export default AdminPanel;
