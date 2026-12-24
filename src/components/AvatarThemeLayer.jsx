export default function AvatarThemeLayer({ theme, effect }) {
  return (
    <span className="profile-frame-theme" data-avatar-theme={effect} aria-hidden="true">
      {theme.ornaments.map(([icon, position, tone, motion]) => {
        const Icon = icon;
        return <span key={position} className="profile-theme-ornament" data-position={position} data-motion={motion}
          style={{ '--theme-ink': `var(--frame-${tone})` }}>
          <Icon size="100%" strokeWidth={2.2} focusable="false" />
        </span>;
      })}
    </span>
  );
}
