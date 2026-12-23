import { useRef, useState } from 'react';
import { Flag, Send } from 'lucide-react';
import { EditSectionDialog } from './SectionEditor';
import FilterOptionButton from './FilterOptionButton';
import { COLLECTION_REPORT_REASONS, MAX_REPORT_DETAILS, REPORT_REASONS } from '../config/contentReports';
import { submitCollectionReport, submitContentReport } from '../services/reports';
import { useToast } from '../hooks/useToast';

export default function ReportContentDialog({ contentId, collectionId, title, onClose }) {
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const { showToast } = useToast();
  const isCollection = Boolean(collectionId);
  const reasons = isCollection ? COLLECTION_REPORT_REASONS : REPORT_REASONS;
  const valid = Boolean(reason && (reason !== 'other' || details.trim()));

  const submit = async event => {
    event.preventDefault();
    if (!valid || pending.current) return;
    pending.current = true;
    setSaving(true);
    setError('');
    try {
      const created = isCollection
        ? await submitCollectionReport({ collectionId, reason, details })
        : await submitContentReport({ contentId, reason, details });
      const duplicateMessage = isCollection ? 'Ya tienes un reporte pendiente para esta colección.' : 'Ya tienes un reporte pendiente para este mod.';
      showToast(created ? 'Reporte enviado correctamente.' : duplicateMessage, created ? 'success' : 'info');
      onClose();
    } catch (err) {
      setError(['22023', '42501'].includes(err?.code) ? err.message : 'No se pudo enviar el reporte. Inténtalo nuevamente.');
    } finally {
      pending.current = false;
      setSaving(false);
    }
  };

  return (
    <EditSectionDialog title={isCollection ? 'Reportar colección' : 'Reportar contenido'} onClose={onClose} onSubmit={submit}
      hasChanges={valid} hasUnsavedChanges={Boolean(reason || details.trim())} saving={saving} error={error}
      confirmText="Enviar reporte" savingText="Enviando..." confirmIcon={Send}>
      <div className="flex items-center gap-2.5 rounded-xl bg-primary-50 p-3 dark:bg-primary-500/10">
        <Flag size={19} className="shrink-0 text-primary-600 dark:text-primary-400" aria-hidden="true" />
        <p className="min-w-0 break-words text-sm font-semibold text-gray-800 dark:text-gray-100">{title || (isCollection ? 'Colección' : 'Mod')}</p>
      </div>
      <div role="group" aria-label="Motivo del reporte" className="space-y-2">
        <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Selecciona el motivo del reporte</p>
        {reasons.map(option => (
          <FilterOptionButton key={option.id} icon={option.icon} variant="row" selected={reason === option.id}
            onClick={() => { setReason(option.id); setError(''); }}>
            {option.label}
          </FilterOptionButton>
        ))}
      </div>
      <label className="block space-y-1.5 text-sm font-medium text-gray-700 dark:text-gray-300">
        <span>Detalles {reason === 'other' ? '(obligatorio)' : '(opcional)'}</span>
        <textarea rows={3} maxLength={MAX_REPORT_DETAILS} value={details} onChange={event => setDetails(event.target.value)}
          required={reason === 'other'} placeholder="Describe el problema que encontraste" className="w-full resize-y rounded-xl bg-gray-50 p-3 text-sm dark:bg-[#222529] dark:text-white" />
      </label>
      <p className="text-right text-xs text-gray-500 dark:text-gray-400">{details.length}/{MAX_REPORT_DETAILS}</p>
    </EditSectionDialog>
  );
}
