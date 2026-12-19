import { createContext, useContext, useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import DataTable, { Column } from 'datatables.net-react';
import DataTables from 'datatables.net-dt';
import 'datatables.net-dt/css';
import { CheckSquare, Square, Layers, Eye, Heart, MessageCircle, Download, Edit3, Trash2 } from 'lucide-react';
import { clsx } from 'clsx';
import { InlinePlaceholder } from './Placeholder';
import PlaceholderImage from './PlaceholderImage';
import { formatContentDate } from '../utils/contentDate';
import { getTotalDownloads } from '../utils/downloadCount';
import { getTableOrder, getTableOrderMode } from '../utils/contentTableOrder';
import './content-data-table.css';

// Configuración estática de la biblioteca, no es un hook de React.
// eslint-disable-next-line react-hooks/rules-of-hooks
DataTable.use(DataTables);

const CellContext = createContext(null);
const ORDERED_COLUMNS = ['image', 'title', 'category', 'creator', 'aporte', 'visibility', 'date', 'views', 'likes', 'comments', 'downloads', 'status', 'actions'];
const LANGUAGE = {
  emptyTable: 'No hay datos disponibles',
  zeroRecords: 'No se encontraron resultados',
  info: 'Mostrando _START_ a _END_ de _TOTAL_ mods',
  infoEmpty: 'Mostrando 0 mods',
  lengthMenu: 'Mostrar _MENU_ mods',
  paginate: { first: 'Primera', last: 'Última', next: 'Siguiente', previous: 'Anterior' },
  aria: { orderable: ': ordenar columna', orderableReverse: ': invertir orden' }
};

const ROW_ACTION_CLASS = 'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2';
const VIEW_ACTION_CLASS = 'border-primary-100 bg-primary-50 text-primary-600 hover:border-primary-300 hover:bg-primary-100 focus-visible:outline-primary-500 dark:border-primary-900/40 dark:bg-primary-900/20 dark:text-primary-400 dark:hover:bg-primary-900/40';
const EDIT_ACTION_CLASS = 'border-blue-100 bg-blue-50 text-blue-600 hover:border-blue-300 hover:bg-blue-100 focus-visible:outline-blue-500 dark:border-blue-900/40 dark:bg-blue-900/20 dark:text-blue-400 dark:hover:bg-blue-900/40';
const DELETE_ACTION_CLASS = 'border-red-100 bg-red-50 text-red-600 hover:border-red-300 hover:bg-red-100 focus-visible:outline-red-500 disabled:cursor-wait disabled:opacity-50 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-400 dark:hover:bg-red-900/40';

function SelectCell({ id }) {
  const { selection, onSelect } = useContext(CellContext);
  const selected = selection.includes(id);
  return (
    <button type="button" aria-pressed={selected} aria-label={selected ? 'Deseleccionar mod' : 'Seleccionar mod'}
      onClick={() => onSelect(id)} className="rounded p-1 transition-colors hover:bg-gray-100 dark:hover:bg-gray-800">
      {selected ? <CheckSquare size={16} className="text-primary-600 dark:text-primary-400" /> : <Square size={16} className="text-gray-400" />}
    </button>
  );
}

function CreatorCell({ item, label }) {
  const { onEditCreator } = useContext(CellContext);
  return <button type="button" title="Clic para editar creador" onClick={() => onEditCreator(item, 'creador')} className="max-w-[120px] truncate hover:text-primary-600 dark:hover:text-primary-400">{label}</button>;
}

function StatusCell({ item, label, style }) {
  const { updatingId } = useContext(CellContext);
  return updatingId === item.id
    ? <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-gray-400"><InlinePlaceholder size={12} /> Procesando...</span>
    : <span className={clsx('rounded-md px-2 py-0.5 text-xs font-bold', style)}>{label}</span>;
}

function ActionsCell({ item }) {
  const { actions, onDelete, updatingId } = useContext(CellContext);
  const updating = updatingId === item.id;
  const title = item.titulo || 'mod';
  return (
    <div className="inline-flex w-max items-center justify-center gap-1.5 align-middle">
      {actions.view && <Link to={'/view/' + item.id} title="Ver" aria-label={'Ver ' + title} className={clsx(ROW_ACTION_CLASS, VIEW_ACTION_CLASS)}><Eye size={16} aria-hidden="true" /></Link>}
      {actions.edit && <Link to={'/edit/' + item.id} title="Editar" aria-label={'Editar ' + title} className={clsx(ROW_ACTION_CLASS, EDIT_ACTION_CLASS)}><Edit3 size={16} aria-hidden="true" /></Link>}
      {actions.delete && <button type="button" title="Eliminar" aria-label={'Eliminar ' + title}
        onClick={() => onDelete?.(item.id, item.titulo)} disabled={updating} aria-busy={updating}
        className={clsx(ROW_ACTION_CLASS, DELETE_ACTION_CLASS)}>
        {updating ? <InlinePlaceholder size={16} /> : <Trash2 size={16} aria-hidden="true" />}
      </button>}
    </div>
  );
}

function Metric({ icon, value }) {
  const Icon = icon;
  const { formatNumber } = useContext(CellContext);
  return <span className="inline-flex items-center gap-1"><Icon size={12} />{formatNumber(value)}</span>;
}

const CENTER = { className: 'text-center text-gray-600 dark:text-gray-400' };

export default function ContentDataTable({
  items, columns, actions, selection, onSelect, onSelectAll, isAllSelected, isSomeSelected,
  onEditCreator, onDelete, updatingId, comments, usernames, categories, visibilityConfig, statusConfig,
  formatNumber, orderMode, onOrderChange
}) {
  const tableRef = useRef(null);
  const names = useMemo(() => ['selection', ...ORDERED_COLUMNS.filter(name => columns[name])], [columns]);
  const columnKey = names.join(',');
  const rowData = useMemo(() => items.map(item => ({
    item,
    id: item.id,
    image: item.imagen || item.imagenes?.[0] || '',
    title: item.titulo || 'Sin título',
    category: item.tipo || 'complemento',
    creator: item.creadores?.[0]?.nombre || item.creadores?.[0]?.username || 'N/A',
    aporte: usernames[item.creditos?.[0]?.uid || item.aporte?.uid || item.aporte] || 'N/A',
    visibility: item.visibilidad || 'publico',
    date: Date.parse(item.creado) || 0,
    views: Number(item.vistas) || 0,
    likes: Number(item.likes_count) || 0,
    comments: Number(comments[item.id]) || 0,
    downloads: getTotalDownloads(item.descargas),
    status: item.estado || item.status || 'borrador'
  })), [items, comments, usernames]);

  const [orderName, direction] = getTableOrder(orderMode);
  const orderIndex = names.indexOf(orderName);
  const initialOrder = orderIndex < 0 ? [] : [[orderIndex, direction]];

  useEffect(() => {
    const api = tableRef.current?.dt();
    if (!api || orderIndex < 0) return;
    const current = api.order();
    if (current[0]?.[0] !== orderIndex || current[0]?.[1] !== direction) {
      api.order([[orderIndex, direction]]).draw();
    }
  }, [orderIndex, direction, columnKey]);

  const handleOrder = (_event, settings) => {
    const current = new DataTables.Api(settings).order()[0];
    if (current && names[current[0]] && ['asc', 'desc'].includes(current[1])) {
      onOrderChange(getTableOrderMode(names[current[0]], current[1]));
    }
  };

  const options = {
    autoWidth: false,
    deferRender: true,
    searching: false,
    orderMulti: false,
    order: initialOrder,
    pageLength: 10,
    lengthMenu: [10, 25, 50, 100],
    layout: { topStart: 'pageLength', topEnd: null, bottomStart: 'info', bottomEnd: 'paging' },
    language: LANGUAGE,
    columnDefs: [{ targets: '_all', orderSequence: ['asc', 'desc'] }]
  };

  return (
    <CellContext.Provider value={{ actions, selection, onSelect, onEditCreator, onDelete, updatingId, formatNumber }}>
      <div className="content-datatable overflow-x-auto">
        <button type="button" onClick={onSelectAll} aria-label={isAllSelected ? 'Quitar selección de todos los mods' : 'Seleccionar todos los mods'}
          className="mb-1 inline-flex items-center gap-2 rounded-lg px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800">
          {isAllSelected ? <CheckSquare size={16} className="text-primary-600 dark:text-primary-400" /> : isSomeSelected
            ? <span className="flex h-4 w-4 items-center justify-center rounded border-2 border-primary-600"><span className="h-2 w-2 rounded-sm bg-primary-600" /></span>
            : <Square size={16} className="text-gray-400" />}
          {isAllSelected ? 'Quitar selección' : 'Seleccionar todo'}
        </button>
        <DataTable key={columnKey} ref={tableRef} data={rowData} options={options} onOrder={handleOrder} className="compact hover row-border w-full text-left text-xs">
          <Column title="" data="id" options={{ ...CENTER, orderable: false, width: '2.5rem' }}>{id => <SelectCell id={id} />}</Column>
          {columns.image && <Column title="Imagen" data="image" options={{ ...CENTER, orderable: false, width: '5rem' }}>
            {(image, _type, row) => <Link to={'/view/' + row.id} className="relative mx-auto block h-10 w-16 overflow-hidden rounded-lg bg-gray-100 dark:bg-gray-900">
              {image ? <PlaceholderImage src={image} alt={row.title} className="h-full w-full object-cover" loading="lazy" /> : <span className="flex h-full w-full items-center justify-center text-gray-400"><Layers size={16} /></span>}
            </Link>}
          </Column>}
          {columns.title && <Column title="Título" data="title" options={{ className: 'text-left' }}>
            {(label, _type, row) => <Link to={'/view/' + row.id} className="block max-w-[200px] truncate font-semibold text-gray-900 hover:text-primary-600 hover:underline dark:text-white">{label}</Link>}
          </Column>}
          {columns.category && <Column title="Categoría" data="category" options={CENTER}>
            {value => {
              const category = categories[value] || { nombre: value, color: 'text-gray-500' };
              const Icon = category.icon;
              return <span className={clsx('inline-flex items-center gap-1.5 font-semibold capitalize', category.color)}>{Icon && <Icon size={14} />}{category.nombre}</span>;
            }}
          </Column>}
          {columns.creator && <Column title="Creador" data="creator" options={CENTER}>{(label, _type, row) => <CreatorCell item={row.item} label={label} />}</Column>}
          {columns.aporte && <Column title="Aporte" data="aporte" options={CENTER}>{label => <span className="block max-w-[120px] truncate">{label}</span>}</Column>}
          {columns.visibility && <Column title="Visibilidad" data="visibility" options={CENTER}>
            {value => { const config = visibilityConfig(value); return <span className={clsx('font-medium', config.style)}>{config.label}</span>; }}
          </Column>}
          {columns.date && <Column title="Fecha" data="date" options={CENTER}>{(_date, _type, row) => <span>{formatContentDate(row.item.creado)}</span>}</Column>}
          {columns.views && <Column title="Visualizaciones" data="views" options={CENTER}>{value => <Metric icon={Eye} value={value} />}</Column>}
          {columns.likes && <Column title="Likes" data="likes" options={CENTER}>{value => <Metric icon={Heart} value={value} />}</Column>}
          {columns.comments && <Column title="Comentarios" data="comments" options={CENTER}>{value => <Metric icon={MessageCircle} value={value} />}</Column>}
          {columns.downloads && <Column title="Descargas" data="downloads" options={CENTER}>{value => <Metric icon={Download} value={value} />}</Column>}
          {columns.status && <Column title="Estado" data="status" options={CENTER}>
            {(value, _type, row) => { const config = statusConfig(value); return <StatusCell item={row.item} label={config.label} style={config.style} />; }}
          </Column>}
          {columns.actions && <Column title="Acciones" data="id" options={{ className: 'text-center whitespace-nowrap', orderable: false, width: '7rem' }}>{(_id, _type, row) => <ActionsCell item={row.item} />}</Column>}
        </DataTable>
      </div>
    </CellContext.Provider>
  );
}
