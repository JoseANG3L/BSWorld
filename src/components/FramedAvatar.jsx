import { clsx } from 'clsx';
import AvatarRenderer from './AvatarRenderer';
import './profile-frames.css';

export default function FramedAvatar({ avatar, name, frame, className }) {
  return (
    <div className={clsx('relative isolate shrink-0 rounded-full', frame && 'profile-avatar-frame', className)}
      data-frame-id={frame?.id} data-frame-effect={frame?.effect}
      style={frame ? {
        '--frame-primary': frame.color_primary,
        '--frame-secondary': frame.color_secondary,
        '--frame-accent': frame.color_accent,
      } : undefined}>
      {frame && <div className="profile-frame-effects" aria-hidden="true" title={frame.title}>
        <span className="profile-frame-halo" />
        <span className="profile-frame-ring" />
        <span className="profile-frame-particles" />
      </div>}
      <div className="relative z-[1] h-full w-full overflow-hidden rounded-full shadow-lg">
        <AvatarRenderer avatar={avatar} name={name} />
      </div>
    </div>
  );
}
