import { CheckCircle2, FileText, Hourglass, PencilLine, XCircle } from 'lucide-react';

export const CONTENT_STATUS_OPTIONS = [
  {
    id: 'borrador', aliases: ['draft'], title: 'Borrador',
    desc: 'Guardado sin enviar a revisión.', icon: FileText,
    backgroundColor: 'bg-gray-100 dark:bg-white/10', iconColor: 'text-gray-600 dark:text-gray-300'
  },
  {
    id: 'revision', aliases: ['pending', 'en_revision'], title: 'En revisión',
    desc: 'Pendiente de aprobación.', icon: Hourglass,
    backgroundColor: 'bg-amber-100 dark:bg-amber-900/30', iconColor: 'text-amber-700 dark:text-amber-400'
  },
  {
    id: 'aceptado_con_edicion', aliases: ['published_editing'], title: 'Aceptado con edición',
    desc: 'Versión pública con cambios en revisión.', icon: PencilLine,
    backgroundColor: 'bg-blue-100 dark:bg-blue-900/30', iconColor: 'text-blue-700 dark:text-blue-400'
  },
  {
    id: 'aceptado', aliases: ['published'], title: 'Aceptado',
    desc: 'Aprobado según la visibilidad elegida.', icon: CheckCircle2,
    backgroundColor: 'bg-green-100 dark:bg-green-900/30', iconColor: 'text-green-700 dark:text-green-400'
  },
  {
    id: 'rechazado', aliases: ['rejected'], title: 'Rechazado',
    desc: 'No aprobado tras la revisión.', icon: XCircle,
    backgroundColor: 'bg-red-100 dark:bg-red-900/30', iconColor: 'text-red-700 dark:text-red-400'
  }
];

export function getContentStatusOption(value) {
  return CONTENT_STATUS_OPTIONS.find(option => option.id === value || option.aliases.includes(value));
}
