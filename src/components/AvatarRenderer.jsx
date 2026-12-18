import React, { useState } from 'react';
import { clsx } from 'clsx';
import { User } from 'lucide-react';
import { ICON_MAP } from '../utils/avatarIcons';
import PlaceholderImage from './PlaceholderImage';

const AvatarRenderer = ({ avatar, name, className }) => {
  // --- CASO 1: NO HAY AVATAR (Null/Empty) ---
  // "Si no existe el avatar del usuario usar icono de user"
  if (!avatar) {
    return (
      <div className={clsx("flex items-center justify-center w-full h-full bg-gray-200 dark:bg-gray-700 text-gray-400 dark:text-gray-400 select-none rounded-full", className)}>
        <User style={{ width: '60%', height: '60%' }} strokeWidth={1.5} />
      </div>
    );
  }

  // --- CASO 2: DISEÑO PERSONALIZADO (design|Icono|#Color) ---
  if (avatar.startsWith('design|')) {
    const parts = avatar.split('|');
    const iconName = parts[1]; 
    const colorHex = parts[2]; 
    
    const IconComponent = ICON_MAP[iconName] || User;

    return (
      <div 
        className={clsx("flex items-center justify-center w-full h-full text-white select-none rounded-full", className)}
        style={{ backgroundColor: colorHex }}
        title={name}
      >
        <IconComponent style={{ width: '55%', height: '55%' }} strokeWidth={1.5} />
      </div>
    );
  }

  return <AvatarImage key={avatar} avatar={avatar} name={name} className={className} />;
};

const AvatarImage = ({ avatar, name, className }) => {
  const [hasError, setHasError] = useState(false);
  const seed = name || 'User';
  const fallbackImage = `https://api.dicebear.com/7.x/avataaars/svg?seed=${seed}`;
  const imageSource = hasError ? fallbackImage : avatar;

  return (
    <span className={clsx('relative block h-full w-full overflow-hidden rounded-full', className)}>
      <PlaceholderImage
        src={imageSource}
        alt={name || 'Avatar'}
        className="h-full w-full select-none object-cover"
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        crossOrigin="anonymous"
        onError={() => setHasError(true)}
      />
    </span>
  );
};

export default AvatarRenderer;
