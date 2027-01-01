import React, { useState } from 'react';
import { User } from 'lucide-react';
import { ICON_MAP } from '../utils/avatarIcons';
import PlaceholderImage from './PlaceholderImage';

const AvatarRenderer = ({ avatar, name }) => {
  // --- CASO 1: NO HAY AVATAR (Null/Empty) ---
  // "Si no existe el avatar del usuario usar icono de user"
  if (!avatar) {
    return (
      <span className="flex items-center justify-center w-full h-full bg-gray-200 dark:bg-gray-700 text-gray-400 dark:text-gray-400 select-none rounded-full">
        <User style={{ width: '60%', height: '60%' }} strokeWidth={1.5} />
      </span>
    );
  }

  // --- CASO 2: DISEÑO PERSONALIZADO (design|Icono|#Color) ---
  if (avatar.startsWith('design|')) {
    const parts = avatar.split('|');
    const iconName = parts[1]; 
    const colorHex = parts[2]; 
    
    const IconComponent = ICON_MAP[iconName] || User;

    return (
      <span
        className="flex items-center justify-center w-full h-full text-white select-none rounded-full"
        style={{ backgroundColor: colorHex }}
        title={name}
      >
        <IconComponent style={{ width: '55%', height: '55%' }} strokeWidth={1.5} />
      </span>
    );
  }

  return <AvatarImage key={avatar} avatar={avatar} name={name} />;
};

const AvatarImage = ({ avatar, name }) => {
  const [hasError, setHasError] = useState(false);
  const seed = name || 'User';
  const fallbackImage = `https://api.dicebear.com/7.x/avataaars/svg?seed=${seed}`;
  const imageSource = hasError ? fallbackImage : avatar;

  return (
    <span className="relative block h-full w-full overflow-hidden rounded-full">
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

export default React.memo(AvatarRenderer);
