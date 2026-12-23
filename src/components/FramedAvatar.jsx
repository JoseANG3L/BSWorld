import { clsx } from 'clsx';
import AvatarRenderer from './AvatarRenderer';

export default function FramedAvatar({ className, ...props }) {
  return <div className={clsx('relative shrink-0 rounded-full', className)}>
    <AvatarRenderer {...props} size="large" />
  </div>;
}
