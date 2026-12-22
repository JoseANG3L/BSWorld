import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ExternalLink, Flag, ListFilter, Search, RefreshCw } from 'lucide-react';
import { clsx } from 'clsx';
import { REPORT_STATUSES, REPORT_STATUS_FILTERS, REPORT_TYPE_FILTERS, reportReason, reportStatus } from '../config/contentReports';
import { getContentReportsPage, REPORT_PAGE_SIZE, reviewContentReport } from '../services/reports';
import { formatContentDate } from '../utils/contentDate';
import { useToast } from '../hooks/useToast';
import { useVisitState } from '../hooks/useVisitState';
import { EditSectionDialog } from './SectionEditor';
import FilterDropdown from './FilterDropdown';
import FilterOptionButton from './FilterOptionButton';
import { Placeholder, PlaceholderGroup } from './Placeholder';

function ReportStatus({ status }) {
  const { icon: Icon, label, iconClassName } = reportStatus(status);
  return <span className={clsx('inline-flex items-center gap-1.5 text-xs font-semibold', iconClassName)}><Icon size={15} aria-hidden="true" />{label}</span>;
}

function ReportUser({ user }) {
  return user?.username
    ? <Link to={`/u/${encodeURIComponent(user.username)}`} target="_blank" rel="noreferrer" className="break-words hover:text-primary-600 hover:underline dark:hover:text-primary-400">{user.username}</Link>
    : <span>Usuario eliminado</span>;
}

function getReportTarget(report) {
  const isCollection = report.target_type === 'collection';
  const id = isCollection ? report.collection_id : report.content_id;
  return {
    id,
    label: isCollection ? 'Colección' : 'Mod',
    heading: isCollection ? 'Colección reportada' : 'Mod reportado',
    path: id ? `${isCollection ? '/colecciones' : '/view'}/${id}` : null,
    type: REPORT_TYPE_FILTERS.find(option => option.id === (isCollection ? 'collection' : 'mod'))
  };
}

function ReviewReportDialog({ report, onClose, onReviewed }) {
  const [resolution, setResolution] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const pendingRequest = useRef(false);
  const { showToast } = useToast();
  const pending = report.status === 'pendiente';
  const reason = reportReason(report.reason, report.target_type);
  const target = getReportTarget(report);

  const submit = async event => {
    event.preventDefault();
    if (!pending || !resolution || pendingRequest.current) return;
    pendingRequest.current = true;
    setSaving(true);
    setError('');
    try {
      await reviewContentReport(report.id, resolution);
      showToast('Revisión guardada correctamente.', 'success');
      onReviewed();
    } catch (err) {
      if (err?.code === '40001') {
        showToast('Otro administrador ya revisó este reporte.', 'info');
        onReviewed();
      } else {
        setError('No se pudo guardar la revisión. Inténtalo nuevamente.');
      }
    } finally {
      pendingRequest.current = false;
      setSaving(false);
    }
  };

  return (
    <EditSectionDialog title={pending ? 'Revisar reporte' : 'Detalles del reporte'} onClose={onClose} onSubmit={submit}
      saving={saving} error={error} hasChanges={pending && Boolean(resolution)} showConfirm={pending}
      confirmText="Guardar revisión" cancelText={pending ? 'Cancelar' : 'Cerrar'}>
      <div className="rounded-xl bg-gray-50 p-3 dark:bg-white/5">
        <p className="mb-1 text-xs font-medium text-gray-500 dark:text-gray-400">{target.heading}</p>
        {target.path ? (
          <Link to={target.path} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-2 text-sm font-semibold text-primary-600 hover:underline dark:text-primary-400">
            <span className="min-w-0 break-words">{report.content_title}</span><ExternalLink size={15} className="shrink-0" />
          </Link>
        ) : <p className="break-words text-sm font-semibold">{report.content_title} <span className="text-xs font-normal text-gray-500">(no disponible)</span></p>}
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div className="min-w-0"><dt className="mb-1 text-xs text-gray-500 dark:text-gray-400">Reportado por</dt><dd><ReportUser user={report.reporter} /></dd></div>
        <div><dt className="mb-1 text-xs text-gray-500 dark:text-gray-400">Fecha</dt><dd>{formatContentDate(report.created_at)}</dd></div>
        <div className="min-w-0"><dt className="mb-1 text-xs text-gray-500 dark:text-gray-400">Motivo</dt><dd className="break-words">{reason.label}</dd></div>
        <div><dt className="mb-1 text-xs text-gray-500 dark:text-gray-400">Estado</dt><dd><ReportStatus status={report.status} /></dd></div>
        {!pending && <>
          <div className="min-w-0"><dt className="mb-1 text-xs text-gray-500 dark:text-gray-400">Revisado por</dt><dd><ReportUser user={report.reviewer} /></dd></div>
          <div><dt className="mb-1 text-xs text-gray-500 dark:text-gray-400">Fecha de revisión</dt><dd>{formatContentDate(report.reviewed_at)}</dd></div>
        </>}
      </dl>
      <div className="space-y-1.5">
        <p className="text-sm font-medium">Detalles</p>
        <p className="whitespace-pre-wrap break-words rounded-xl bg-gray-50 p-3 text-sm text-gray-700 [overflow-wrap:anywhere] dark:bg-white/5 dark:text-gray-300">{report.details || 'Sin detalles adicionales.'}</p>
      </div>
      {pending && <div role="group" aria-label="Resultado de la revisión" className="space-y-2">
        <p className="text-sm font-medium">Resultado de la revisión</p>
        {REPORT_STATUSES.filter(option => option.id !== 'pendiente').map(option => (
          <FilterOptionButton key={option.id} icon={option.icon} iconClassName={option.iconClassName} variant="row"
            selected={resolution === option.id} onClick={() => setResolution(option.id)}>{option.label}</FilterOptionButton>
        ))}
      </div>}
    </EditSectionDialog>
  );
}

const rowClass = 'grid min-w-0 grid-cols-2 items-center gap-x-3 gap-y-2 px-3 py-3 text-sm md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_7rem_7rem_7rem] md:px-4';

function ReportRow({ report, onOpen }) {
  const { icon: ReasonIcon, label } = reportReason(report.reason, report.target_type);
  const target = getReportTarget(report);
  const { icon: TargetIcon, iconClassName } = target.type;
  return (
    <li className={rowClass}>
      <div className="col-span-2 min-w-0 md:col-span-1">
        <p className="truncate font-semibold text-gray-900 dark:text-white" title={report.content_title}>{report.content_title}{!target.id && ' (no disponible)'}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
          <span className={clsx('inline-flex items-center gap-1 font-semibold', iconClassName)}><TargetIcon size={14} className="shrink-0" aria-hidden="true" />{target.label}</span>
          <span className="inline-flex min-w-0 items-center gap-1"><ReasonIcon size={14} className="shrink-0" aria-hidden="true" />{label}</span>
        </div>
      </div>
      <div className="min-w-0 text-gray-600 dark:text-gray-300"><span className="mr-1 text-xs text-gray-500 md:hidden">Por</span><ReportUser user={report.reporter} /></div>
      <time dateTime={report.created_at} className="text-right text-xs text-gray-500 dark:text-gray-400 md:text-left">{formatContentDate(report.created_at)}</time>
      <ReportStatus status={report.status} />
      <button type="button" onClick={() => onOpen(report)} className="justify-self-end rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-primary-600 transition-colors hover:bg-primary-50 dark:border-transparent dark:text-primary-400 dark:hover:bg-primary-500/10">
        {report.status === 'pendiente' ? 'Revisar' : 'Ver reporte'}
      </button>
    </li>
  );
}

export default function AdminReports({ onReviewed }) {
  const [status, setStatus] = useVisitState('admin-report-status', 'pendiente');
  const [targetType, setTargetType] = useVisitState('admin-report-type', 'all');
  const [search, setSearch] = useVisitState('admin-report-search', '');
  const [page, setPage] = useVisitState('admin-report-page', 0);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState(null);
  const [selected, setSelected] = useState(null);
  const key = JSON.stringify([status, targetType, search.trim(), page, revision]);
  const current = result?.key === key ? result : null;
  const refresh = () => setRevision(value => value + 1);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await getContentReportsPage({ status, targetType, search, offset: page * REPORT_PAGE_SIZE, signal: controller.signal });
        if (controller.signal.aborted) return;
        if (page > 0 && !response.items.length) { setPage(value => Math.max(0, value - 1)); return; }
        setResult({ key, ...response });
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error('Error al cargar los reportes:', error);
          setResult({ key, error: true });
        }
      }
    }, 200);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [key, status, targetType, search, page, setPage]);

  const handleReviewed = () => {
    setSelected(null);
    refresh();
    onReviewed();
  };

  return (
    <section className="space-y-3 p-2 md:p-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[10rem] flex-1">
          <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true" />
          <input type="search" aria-label="Buscar reportes" placeholder="Buscar por título o detalles" value={search} maxLength={150}
            onChange={event => { setSearch(event.target.value); setPage(0); }} className="search-field h-10 w-full bg-white pl-10 pr-3 text-sm dark:bg-[#1D1F23] dark:text-gray-200" />
        </div>
        <div className="min-w-[10rem] flex-1 sm:max-w-[13rem]">
          <FilterDropdown label="Estado del reporte" value={status} options={REPORT_STATUS_FILTERS} icon={ListFilter}
            onChange={value => { setStatus(value); setPage(0); }} />
        </div>
        <div className="min-w-[10rem] flex-1 sm:max-w-[13rem]">
          <FilterDropdown label="Tipo de publicación" value={targetType} options={REPORT_TYPE_FILTERS} icon={ListFilter}
            onChange={value => { setTargetType(value); setPage(0); }} />
        </div>
        <button type="button" onClick={() => { refresh(); onReviewed(); }} aria-label="Actualizar reportes" title="Actualizar reportes" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-gray-200 bg-white text-gray-500 hover:text-primary-600 dark:border-transparent dark:bg-[#1D1F23] dark:text-gray-400 dark:hover:text-primary-400"><RefreshCw size={17} aria-hidden="true" /></button>
      </div>
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-transparent dark:bg-dark-surface">
        <div className={clsx(rowClass, 'hidden bg-gray-50 text-xs font-semibold text-gray-600 dark:bg-white/5 dark:text-gray-300 md:grid')}>
          <span>Publicación y motivo</span><span>Reportado por</span><span>Fecha</span><span>Estado</span><span className="text-right">Acciones</span>
        </div>
        {!current ? (
          <PlaceholderGroup label="Cargando reportes" className="divide-y divide-gray-100 dark:divide-white/5">
            {Array.from({ length: 5 }, (_, i) => <div key={i} className={rowClass}>
              <div className="col-span-2 space-y-2 md:col-span-1"><Placeholder className="h-4 w-3/4 rounded" /><Placeholder className="h-3 w-1/2 rounded" /></div>
              <Placeholder className="h-4 w-3/4 rounded" /><Placeholder className="h-4 w-20 justify-self-end rounded md:justify-self-start" />
              <Placeholder className="h-4 w-20 rounded" /><Placeholder className="h-8 w-20 justify-self-end rounded-lg" />
            </div>)}
          </PlaceholderGroup>
        ) : current.error ? (
          <div className="space-y-3 p-8 text-center text-sm text-gray-500 dark:text-gray-400" role="alert">
            <p>No se pudieron cargar los reportes.</p><button type="button" onClick={refresh} className="font-semibold text-primary-600 hover:underline dark:text-primary-400">Reintentar</button>
          </div>
        ) : !current.items.length ? (
          <div className="flex flex-col items-center gap-2 p-8 text-center text-sm text-gray-500 dark:text-gray-400"><Flag size={26} aria-hidden="true" />{search.trim() ? 'No se encontraron reportes.' : status === 'pendiente' ? 'No hay reportes pendientes.' : 'No hay reportes con este estado.'}</div>
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-white/5">{current.items.map(report => <ReportRow key={report.id} report={report} onOpen={setSelected} />)}</ul>
        )}
      </div>
      {(page > 0 || current?.hasMore) && <nav aria-label="Paginación de reportes" className="flex items-center justify-between gap-2 text-sm">
        <button type="button" disabled={page === 0 || !current} onClick={() => setPage(value => value - 1)} className="flex items-center gap-1 rounded-lg border border-gray-200 p-2 dark:border-gray-700 disabled:opacity-50"><ChevronLeft size={16} />Anterior</button>
        <span className="text-gray-500 dark:text-gray-400">Página {page + 1}</span>
        <button type="button" disabled={!current?.hasMore} onClick={() => setPage(value => value + 1)} className="flex items-center gap-1 rounded-lg border border-gray-200 p-2 dark:border-gray-700 disabled:opacity-50">Siguiente<ChevronRight size={16} /></button>
      </nav>}
      {selected && <ReviewReportDialog report={selected} onClose={() => setSelected(null)} onReviewed={handleReviewed} />}
    </section>
  );
}
