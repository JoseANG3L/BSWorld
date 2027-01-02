import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../services/supabaseClient';
import { invalidateUserProfile } from '../services/api';
import {
  User, Camera, Palette, Link as LinkIcon, Youtube, Twitter, Instagram, Linkedin,
  Github, Globe, MessageCircle, Eye, EyeOff, Check, Lock
} from 'lucide-react';
import { clsx } from 'clsx';
import { ICON_MAP } from '../utils/avatarIcons';
import AvatarRenderer from '../components/AvatarRenderer';
import PageHeader from '../components/PageHeader';
import { SummaryPanel, SummaryRow, EditSectionDialog } from '../components/SectionEditor';
import { useToast } from '../hooks/useToast';

const AVATAR_COLORS = [
  '#ef4444', '#f97316', '#eab308', '#22c55e', '#06b6d4',
  '#3b82f6', '#6366f1', '#a855f7', '#ec4899', '#64748b',
  '#18181b', '#78350f', '#881337', '#1e3a8a', '#134e4a'
];

const SOCIAL_FIELDS = [
  { name: 'youtube', label: 'YouTube', icon: Youtube, placeholder: 'https://youtube.com/@tu-canal', accent: 'group-focus-within:text-red-500' },
  { name: 'twitter', label: 'Twitter / X', icon: Twitter, placeholder: 'https://x.com/tu-usuario', accent: 'group-focus-within:text-sky-400' },
  { name: 'instagram', label: 'Instagram', icon: Instagram, placeholder: 'https://instagram.com/tu-usuario', accent: 'group-focus-within:text-pink-500' },
  { name: 'discord', label: 'Discord', icon: MessageCircle, placeholder: 'https://discord.gg/servidor', accent: 'group-focus-within:text-indigo-500' },
  { name: 'github', label: 'GitHub', icon: Github, placeholder: 'https://github.com/tu-usuario', accent: 'group-focus-within:text-gray-700 dark:group-focus-within:text-gray-200' },
  { name: 'linkedin', label: 'LinkedIn', icon: Linkedin, placeholder: 'https://linkedin.com/in/tu-usuario', accent: 'group-focus-within:text-blue-600' },
  { name: 'website', label: 'Sitio web', icon: Globe, placeholder: 'https://tu-sitio.com', accent: 'group-focus-within:text-purple-500' }
];

const LABELS = {
  username: 'Nombre de usuario',
  descripcion: 'Descripción',
  avatar: 'Avatar',
  password: 'Contraseña',
  delete: 'Cuenta',
  ...Object.fromEntries(SOCIAL_FIELDS.map(field => [field.name, field.label]))
};

const PROFILE_FIELDS = ['username', 'avatar', 'descripcion', ...SOCIAL_FIELDS.map(field => field.name)];
const INPUT_CLASS = 'w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-800 outline-none transition-all placeholder:text-gray-400 dark:border-gray-600 dark:bg-[#222529] dark:text-gray-100 dark:placeholder:text-gray-500';
const LABEL_CLASS = 'mb-1.5 block text-xs font-semibold text-gray-700 dark:text-gray-300';

const getPasswordStrength = (password) => {
  if (!password) return 0;
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  return Math.min(score, 4);
};

const STRENGTH_META = [
  { label: '', color: 'bg-gray-200 dark:bg-white/10' },
  { label: 'Débil', color: 'bg-red-500' },
  { label: 'Regular', color: 'bg-amber-500' },
  { label: 'Buena', color: 'bg-lime-500' },
  { label: 'Fuerte', color: 'bg-emerald-500' }
];

function AvatarEditor({ value, username, onChange }) {
  const isDesign = value.startsWith('design|');
  const [, initialIcon, initialColor] = isDesign ? value.split('|') : [];
  const [icon, setIcon] = useState(initialIcon || 'User');
  const [color, setColor] = useState(initialColor || '#3b82f6');
  const [url, setUrl] = useState(isDesign ? '' : value);

  const selectDesign = (nextIcon, nextColor) => {
    setIcon(nextIcon);
    setColor(nextColor);
    onChange('design|' + nextIcon + '|' + nextColor);
  };

  return (
    <div className="space-y-4">
      <div className="mx-auto h-20 w-20 overflow-hidden rounded-full bg-gray-100 ring-2 ring-primary-100 dark:bg-[#252525] dark:ring-primary-900/40">
        <AvatarRenderer avatar={value} name={username} />
      </div>
      <div className="flex gap-1 rounded-xl bg-gray-100 p-1 dark:bg-white/5">
        {[
          { mode: 'url', label: 'URL', icon: LinkIcon, action: () => onChange(url) },
          { mode: 'design', label: 'Diseñar', icon: Palette, action: () => selectDesign(icon, color) }
        ].map(item => {
          const { mode, label, icon: Icon, action } = item;
          const selected = isDesign === (mode === 'design');
          return (
            <button key={mode} type="button" onClick={action} aria-pressed={selected}
              className={clsx('flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors', selected
                ? 'bg-white text-primary-600 shadow-sm dark:bg-[#2a2c31] dark:text-primary-400'
                : 'text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200')}>
              <Icon size={14} />{label}
            </button>
          );
        })}
      </div>
      {isDesign ? (
        <>
          <div>
            <p className={LABEL_CLASS}>Icono</p>
            <div className="grid grid-cols-5 gap-2 sm:grid-cols-7 md:grid-cols-9">
              {Object.entries(ICON_MAP).map(([name, iconComponent]) => {
                const Icon = iconComponent;
                return (
                <button key={name} type="button" onClick={() => selectDesign(name, color)} aria-pressed={icon === name} aria-label={name}
                  className={clsx('flex aspect-square items-center justify-center rounded-lg border transition-colors', icon === name
                    ? 'border-primary-500 bg-primary-50 text-primary-600 dark:border-primary-400 dark:bg-primary-500/15 dark:text-primary-300'
                    : 'border-gray-300 text-gray-500 hover:bg-gray-100 dark:border-gray-600 dark:text-gray-400 dark:hover:bg-white/5')}>
                  <Icon size={23} strokeWidth={1.5} />
                </button>
                );
              })}
            </div>
          </div>
          <div>
            <p className={LABEL_CLASS}>Color</p>
            <div className="flex flex-wrap gap-2">
              {AVATAR_COLORS.map(item => (
                <button key={item} type="button" onClick={() => selectDesign(icon, item)} aria-pressed={color === item} aria-label={'Color ' + item}
                  className={clsx('flex h-8 w-8 items-center justify-center rounded-full transition-all', color === item
                    ? 'ring-2 ring-primary-500 ring-offset-2 ring-offset-white dark:ring-offset-[#1a1b1e]' : 'ring-1 ring-black/10 dark:ring-white/15')}
                  style={{ backgroundColor: item }}>
                  {color === item && <Check size={14} className="text-white drop-shadow" strokeWidth={3} />}
                </button>
              ))}
            </div>
          </div>
        </>
      ) : (
        <div>
          <label htmlFor="profile-avatar" className={LABEL_CLASS}>URL del avatar</label>
          <div className="relative">
            <Camera size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input id="profile-avatar" type="text" value={value} onChange={event => { setUrl(event.target.value); onChange(event.target.value); }}
              placeholder="https://ejemplo.com/mi-avatar.png" className={clsx(INPUT_CLASS, 'pl-10')} />
          </div>
        </div>
      )}
    </div>
  );
}

function PasswordEditor({ value, onChange }) {
  const [shown, setShown] = useState({});
  const strength = getPasswordStrength(value.newPassword);

  return (
    <div className="space-y-3">
      {[
        { field: 'newPassword', label: 'Nueva contraseña', placeholder: 'Mínimo 6 caracteres' },
        { field: 'confirmPassword', label: 'Confirmar contraseña', placeholder: 'Repite la contraseña' }
      ].map(({ field, label, placeholder }) => (
        <div key={field}>
          <label htmlFor={field} className={LABEL_CLASS}>{label}</label>
          <div className="relative">
            <Lock size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input id={field} type={shown[field] ? 'text' : 'password'} value={value[field]}
              onChange={event => onChange({ ...value, [field]: event.target.value })}
              autoComplete="new-password" required minLength={6} placeholder={placeholder} className={clsx(INPUT_CLASS, 'pl-10 pr-10')} />
            <button type="button" onClick={() => setShown(previous => ({ ...previous, [field]: !previous[field] }))}
              aria-label={(shown[field] ? 'Ocultar ' : 'Mostrar ') + label.toLowerCase()}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
              {shown[field] ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </div>
      ))}
      {value.newPassword && (
        <div className="flex items-center gap-2">
          <div className="flex flex-1 gap-1">
            {[1, 2, 3, 4].map(level => (
              <span key={level} className={clsx('h-1 flex-1 rounded-full', strength >= level ? STRENGTH_META[strength].color : 'bg-gray-200 dark:bg-white/10')} />
            ))}
          </div>
          <span className="text-xs font-medium text-gray-500 dark:text-gray-400">{STRENGTH_META[strength].label}</span>
        </div>
      )}
    </div>
  );
}

function ProfileSettings({ user, updateUserProfile }) {
  const { showToast } = useToast();
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const profile = Object.fromEntries(PROFILE_FIELDS.map(field => [field, user[field] || '']));
  const joinDate = user.createdat ? new Date(user.createdat).toLocaleDateString('es-ES', { year: 'numeric', month: 'long', day: 'numeric' }) : 'Desconocida';
  const completion = Math.round(([profile.username, profile.descripcion, profile.avatar].filter(Boolean).length
    + (SOCIAL_FIELDS.some(field => profile[field.name].trim()) ? 1 : 0)) / 4 * 100);

  const openEditor = (field) => {
    setError('');
    const value = field === 'password' ? { newPassword: '', confirmPassword: '' } : field === 'delete' ? '' : profile[field];
    setEditing({ field, value });
  };

  const changeValue = (value) => {
    setEditing(previous => ({ ...previous, value }));
    setError('');
  };

  const closeEditor = () => {
    if (saving) return;
    setEditing(null);
    setError('');
  };

  const hasChanges = editing && (editing.field === 'password'
    ? Boolean(editing.value.newPassword && editing.value.confirmPassword)
    : editing.field === 'delete' ? editing.value === 'ELIMINAR' : editing.value !== profile[editing.field]);

  const saveSection = async (event) => {
    event.preventDefault();
    if (saving || !hasChanges) return;
    const { field, value } = editing;
    setSaving(true);
    setError('');

    try {
      if (field === 'password') {
        if (value.newPassword !== value.confirmPassword) throw new Error('Las contraseñas nuevas no coinciden');
        if (value.newPassword.length < 6) throw new Error('La contraseña debe tener al menos 6 caracteres');
        const { error: authError } = await supabase.auth.updateUser({ password: value.newPassword });
        if (authError) throw authError;
        showToast('Contraseña actualizada correctamente');
      } else if (field === 'delete') {
        if (value !== 'ELIMINAR') return;
        const { error: dbError } = await supabase.from('users').delete().eq('id', user.id);
        if (dbError) throw dbError;
        await supabase.auth.signOut();
        window.location.href = '/';
        return;
      } else {
        const changes = { [field]: field === 'username' ? value.trim() : value };
        if (field === 'username') {
          if (!changes.username || changes.username.length > 20) throw new Error('El nombre de usuario debe tener entre 1 y 20 caracteres');
          const { data: available, error: lookupError } = await supabase.rpc('is_profile_username_available', { p_username: changes.username });
          if (lookupError) throw lookupError;
          if (!available) throw new Error('El nombre de usuario ya está en uso o pertenece a un perfil anterior');
        }
        if (field === 'avatar') {
          const { error: authError } = await supabase.auth.updateUser({ data: changes });
          if (authError) throw authError;
        }
        const { data: saved, error: dbError } = await supabase.from('users').update(changes).eq('id', user.id).select('id').maybeSingle();
        if (dbError) throw dbError;
        if (!saved) throw new Error('No se pudo actualizar el perfil. Verifica tus permisos.');
        if (field === 'username') invalidateUserProfile(user.id);
        await updateUserProfile(changes);
        if (field === 'username') {
          // La actualización del perfil y sus créditos ya se confirmó en la misma transacción.
          try {
            const { error: authError } = await supabase.auth.updateUser({ data: changes });
            if (authError) throw authError;
          } catch (authError) {
            console.error('No se pudo sincronizar el nombre en los datos de autenticación:', authError);
          }
          showToast('Nombre de usuario y créditos actualizados correctamente.');
        } else {
          showToast('Perfil actualizado correctamente');
        }
      }
      setEditing(null);
    } catch (failure) {
      const message = failure?.message || 'Error al guardar los cambios';
      if (failure?.code === '23505' || message.includes('duplicate')) {
        setError('El nombre de usuario ya está en uso');
      } else if (message.includes('network')) {
        setError('Error de conexión. Verifica tu internet');
      } else {
        setError(message);
      }
    } finally {
      setSaving(false);
    }
  };

  const renderEditor = () => {
    const { field, value } = editing;
    if (field === 'avatar') return <AvatarEditor value={value} username={profile.username} onChange={changeValue} />;
    if (field === 'password') return <PasswordEditor value={value} onChange={changeValue} />;
    if (field === 'delete') return (
      <div className="space-y-3">
        <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">Esta acción es irreversible. Todos tus datos serán eliminados permanentemente.</p>
        <label htmlFor="delete-confirmation" className={LABEL_CLASS}>Escribe <strong>ELIMINAR</strong> para confirmar</label>
        <input id="delete-confirmation" value={value} onChange={event => changeValue(event.target.value)} placeholder="ELIMINAR" className={INPUT_CLASS} />
      </div>
    );
    if (field === 'descripcion') return (
      <div>
        <label htmlFor="profile-description" className={LABEL_CLASS}>Descripción</label>
        <textarea id="profile-description" value={value} onChange={event => changeValue(event.target.value)} maxLength={200} rows={4}
          placeholder="Cuéntanos algo sobre ti, tus mods o tu estilo..." className={clsx(INPUT_CLASS, 'resize-none')} />
        <p className="mt-1 text-right text-xs text-gray-500 dark:text-gray-400">{value.length}/200</p>
      </div>
    );
    const social = SOCIAL_FIELDS.find(item => item.name === field);
    const Icon = social?.icon || User;
    return (
      <div>
        <label htmlFor={'profile-' + field} className={LABEL_CLASS}>{LABELS[field]}</label>
        <div className="relative">
          <Icon size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input id={'profile-' + field} type={social ? 'url' : 'text'} value={value} onChange={event => changeValue(event.target.value)}
            placeholder={social?.placeholder || 'Tu nombre de usuario'} required={!social} maxLength={social ? undefined : 20}
            className={clsx(INPUT_CLASS, 'pl-10')} />
        </div>
        {!social && <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Máximo 20 caracteres. Se usa en la URL de tu perfil.</p>}
      </div>
    );
  };

  return (
    <div className="mx-auto w-full max-w-7xl space-y-3 p-2 pb-5 md:space-y-4 md:p-3 animate-fade-in-up" style={{ animationDuration: '200ms' }}>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader title="Configuración" icon={User} gradientClass="from-primary-500 to-indigo-500" />
        <div className="text-xs text-gray-500 dark:text-gray-400">Perfil completado <span className="font-semibold text-primary-600 dark:text-primary-400">{completion}%</span></div>
      </header>
      <div className="grid grid-cols-1 items-start gap-3 md:gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-3 md:space-y-4">
          <SummaryPanel title="Perfil público">
            <SummaryRow field="avatar" label={LABELS.avatar} onEdit={openEditor}>
              <span className="relative block h-12 w-12 overflow-hidden rounded-full"><AvatarRenderer avatar={profile.avatar} name={profile.username} /></span>
            </SummaryRow>
            <SummaryRow field="username" label={LABELS.username} onEdit={openEditor}><span className="notranslate" translate="no">{profile.username || 'Sin nombre'}</span></SummaryRow>
            <SummaryRow field="descripcion" label={LABELS.descripcion} onEdit={openEditor}>
              <p className="whitespace-pre-wrap">{profile.descripcion || 'Sin descripción'}</p>
            </SummaryRow>
            <SummaryRow label="Tipo de cuenta">{user.role === 'admin' ? 'Administrador' : 'Miembro'}</SummaryRow>
            <SummaryRow label="Miembro desde">{joinDate}</SummaryRow>
          </SummaryPanel>

          <SummaryPanel title="Redes sociales">
            {SOCIAL_FIELDS.map(({ name, label }) => (
              <SummaryRow key={name} field={name} label={label} onEdit={openEditor}>{profile[name] || 'Sin enlace'}</SummaryRow>
            ))}
          </SummaryPanel>
        </div>

        <div className="min-w-0 space-y-3 md:space-y-4">
          <SummaryPanel title="Seguridad">
            <SummaryRow label="Correo electrónico"><span className="notranslate" translate="no">{user.email || 'Sin correo'}</span></SummaryRow>
            <SummaryRow field="password" label={LABELS.password} onEdit={openEditor}>••••••••</SummaryRow>
          </SummaryPanel>

          <SummaryPanel title="Zona de peligro">
            <SummaryRow field="delete" label={LABELS.delete} onEdit={openEditor} actionText="Eliminar" danger>
              Eliminar tu cuenta borrará tu perfil y datos asociados de forma permanente.
            </SummaryRow>
          </SummaryPanel>
        </div>
      </div>

      {editing && (
        <EditSectionDialog key={editing.field}
          title={editing.field === 'delete' ? 'Eliminar cuenta' : 'Cambiar ' + LABELS[editing.field].toLowerCase()}
          wide={editing.field === 'avatar'}
          saving={saving} hasChanges={hasChanges} error={error} onClose={closeEditor} onSubmit={saveSection}
          hasUnsavedChanges={editing.field === 'password' ? Boolean(editing.value.newPassword || editing.value.confirmPassword) : hasChanges}
          noValidate={false}
          danger={editing.field === 'delete'}
          confirmText={editing.field === 'delete' ? 'Eliminar cuenta definitivamente' : editing.field === 'password' ? 'Actualizar contraseña' : 'Guardar cambios'}
          savingText={editing.field === 'delete' ? 'Eliminando...' : editing.field === 'password' ? 'Actualizando...' : 'Guardando...'}>
          {renderEditor()}
        </EditSectionDialog>
      )}
    </div>
  );
}

export default function Configuracion() {
  const { user, updateUserProfile } = useAuth();
  return user ? <ProfileSettings key={user.id} user={user} updateUserProfile={updateUserProfile} /> : null;
}
