import { Globe, Link, Lock } from 'lucide-react';

export const VISIBILITY_OPTIONS = [
  { id: 'publico', title: 'Público', icon: Globe, desc: 'Visible para toda la comunidad en el catálogo.', color: 'border-blue-500', iconColor: 'text-green-600 dark:text-green-400' },
  { id: 'privado', title: 'Privado', icon: Lock, desc: 'Solo tú podrás verlo desde tu panel de control.', color: 'border-red-500', iconColor: 'text-red-600 dark:text-red-400' },
  { id: 'no-listado', title: 'No Listado', icon: Link, desc: 'Acceso únicamente mediante enlace directo.', color: 'border-amber-500', iconColor: 'text-yellow-600 dark:text-yellow-400' }
];
