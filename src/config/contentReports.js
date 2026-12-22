import { AlertCircle, Copyright, Flag, Link2Off, MessageSquare, ShieldAlert, Clock, CheckCircle2, XCircle, ListFilter, FileBox, Layers } from 'lucide-react';

export const MAX_REPORT_DETAILS = 1500;

export const REPORT_REASONS = [
  { id: 'broken_link', label: 'Enlace de descarga roto', icon: Link2Off },
  { id: 'suspicious_file', label: 'Archivo sospechoso', icon: ShieldAlert },
  { id: 'inappropriate', label: 'Contenido inapropiado', icon: Flag },
  { id: 'copyright', label: 'Problema de autoría o derechos', icon: Copyright },
  { id: 'incorrect_info', label: 'Información incorrecta', icon: AlertCircle },
  { id: 'other', label: 'Otro', icon: MessageSquare }
];

const COLLECTION_REASON_LABELS = {
  broken_link: 'Incluye enlaces de descarga rotos',
  suspicious_file: 'Incluye archivos sospechosos'
};

export const COLLECTION_REPORT_REASONS = REPORT_REASONS.map(reason => ({
  ...reason,
  label: COLLECTION_REASON_LABELS[reason.id] ?? reason.label
}));

export const REPORT_TYPE_FILTERS = [
  { id: 'all', label: 'Todos los tipos', icon: ListFilter },
  { id: 'mod', label: 'Mods', icon: FileBox, iconClassName: 'text-blue-600 dark:text-blue-400' },
  { id: 'collection', label: 'Colecciones', icon: Layers, iconClassName: 'text-purple-600 dark:text-purple-400' }
];

export const REPORT_STATUSES = [
  { id: 'pendiente', label: 'Pendiente', icon: Clock, iconClassName: 'text-amber-600 dark:text-amber-400' },
  { id: 'resuelto', label: 'Resuelto', icon: CheckCircle2, iconClassName: 'text-emerald-600 dark:text-emerald-400' },
  { id: 'descartado', label: 'Descartado', icon: XCircle, iconClassName: 'text-gray-500 dark:text-gray-400' }
];

export const REPORT_STATUS_FILTERS = [
  { id: 'all', label: 'Todos los estados', icon: ListFilter },
  ...REPORT_STATUSES
];

export const reportReason = (id, targetType) => (targetType === 'collection' ? COLLECTION_REPORT_REASONS : REPORT_REASONS).find(reason => reason.id === id);
export const reportStatus = id => REPORT_STATUSES.find(status => status.id === id);
