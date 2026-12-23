import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../hooks/useToast';
import { InlinePlaceholder } from '../components/Placeholder';
import { PageSkeleton } from '../components/LoadingSkeletons';

export default function RecuperarContrasena() {
  const { loading, passwordRecovery, resetPassword, cancelPasswordRecovery } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);

  const savePassword = async event => {
    event.preventDefault();
    if (pending.current) return;
    setError('');
    if (password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (password !== confirmation) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    pending.current = true;
    setSaving(true);
    try {
      await resetPassword(password);
      showToast('Contraseña actualizada correctamente.');
      navigate('/', { replace: true });
    } catch (failure) {
      setError(failure.code === 'same_password' ? 'La nueva contraseña debe ser diferente de la anterior.'
        : failure.message || 'No se pudo actualizar la contraseña. Inténtalo de nuevo.');
    } finally {
      pending.current = false;
      setSaving(false);
    }
  };

  const cancel = async () => {
    if (pending.current) return;
    pending.current = true;
    setSaving(true);
    try {
      await cancelPasswordRecovery();
      navigate('/login', { replace: true });
    } catch {
      setError('No se pudo cerrar la sesión de recuperación. Inténtalo de nuevo.');
    } finally {
      pending.current = false;
      setSaving(false);
    }
  };

  if (loading) return <PageSkeleton fullscreen label="Verificando enlace de recuperación" />;

  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-gray-50 p-4 dark:bg-dark-bg">
      <section className="w-full max-w-md space-y-5 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-[#1D1F23] sm:p-8">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary-100 text-primary-600 dark:bg-primary-500/20 dark:text-primary-400"><Lock size={22} aria-hidden="true" /></span>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Restablecer contraseña</h1>
        </div>
        {!passwordRecovery ? (
          <>
            <p className="text-sm leading-relaxed text-gray-600 dark:text-gray-300">El enlace de recuperación no es válido o ha caducado. Vuelve al inicio de sesión para solicitar uno nuevo.</p>
            <Link to="/login" replace className="flex h-11 items-center justify-center rounded-xl bg-primary-600 text-sm font-semibold text-white hover:bg-primary-700">Volver a iniciar sesión</Link>
          </>
        ) : (
          <>
            <p className="text-sm text-gray-600 dark:text-gray-300">Escribe y confirma tu nueva contraseña.</p>
            {error && <p role="alert" className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-900/20 dark:text-red-300"><AlertCircle size={18} className="shrink-0" aria-hidden="true" />{error}</p>}
            <form onSubmit={savePassword} className="space-y-4" noValidate>
              {[
                { id: 'recovery-password', label: 'Nueva contraseña', value: password, setValue: setPassword, show: showPassword, setShow: setShowPassword },
                { id: 'recovery-password-confirmation', label: 'Confirmar contraseña', value: confirmation, setValue: setConfirmation, show: showConfirmation, setShow: setShowConfirmation },
              ].map(({ id, label, value, setValue, show, setShow }) => (
                <div key={id} className="space-y-1.5">
                  <label htmlFor={id} className="block text-sm font-semibold text-gray-700 dark:text-gray-200">{label}</label>
                  <div className="relative">
                    <input id={id} type={show ? 'text' : 'password'} autoComplete="new-password" required minLength={6} value={value}
                      onChange={event => setValue(event.target.value)} disabled={saving}
                      className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 pr-11 text-sm outline-none dark:border-gray-700 dark:bg-[#222529] dark:text-white" />
                    <button type="button" aria-label={`${show ? 'Ocultar' : 'Mostrar'} ${label.toLowerCase()}`} onClick={() => setShow(previous => !previous)} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200">
                      {show ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
              ))}
              <button type="submit" disabled={saving} aria-busy={saving} className="flex h-11 w-full items-center justify-center rounded-xl bg-primary-600 text-sm font-bold text-white hover:bg-primary-700 disabled:opacity-50">
                {saving ? <InlinePlaceholder size={16} width={112} label="Actualizando contraseña" /> : 'Actualizar contraseña'}
              </button>
              <button type="button" disabled={saving} onClick={cancel} className="w-full rounded-xl px-3 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-100 disabled:opacity-50 dark:text-gray-300 dark:hover:bg-white/5">Cancelar recuperación</button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}
