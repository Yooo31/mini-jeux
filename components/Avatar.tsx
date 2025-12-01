// components/Avatar.tsx
import { Avatar as ShadcnAvatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

interface AvatarProps {
  name: string;
  avatar?: string;
  size?: 'sm' | 'md' | 'lg';
}

const sizeClasses = {
  sm: 'h-10 w-10 text-sm',
  md: 'h-14 w-14 text-lg',
  lg: 'h-20 w-20 text-2xl',
};

export const Avatar = ({ name, avatar, size = 'md' }: AvatarProps) => {
  const initial = name.charAt(0).toUpperCase();

  return (
    <ShadcnAvatar className={sizeClasses[size]}>
      {avatar && <AvatarImage src={avatar} alt={name} />}
      <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-600 text-white font-semibold">
        {initial}
      </AvatarFallback>
    </ShadcnAvatar>
  );
};
