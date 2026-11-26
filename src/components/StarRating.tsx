import React, { useState } from 'react';

interface StarRatingProps {
  rating: number;
  size?: number;
  emptyColorClass?: string;
}

export const StarRating: React.FC<StarRatingProps> = ({
  rating,
  size = 16,
  emptyColorClass = 'text-slate-300',
}) => {
  const rounded = Math.round(rating);
  return (
    <span
      className="inline-flex items-center gap-0.5 shrink-0"
      role="img"
      aria-label={`Valutazione: ${rating} su 5 stelle`}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <svg
          key={star}
          width={size}
          height={size}
          viewBox="0 0 20 20"
          fill="currentColor"
          aria-hidden="true"
          focusable="false"
          className={star <= rounded ? 'text-amber-500' : emptyColorClass}
        >
          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
        </svg>
      ))}
    </span>
  );
};

interface ReviewerAvatarProps {
  name: string;
  avatarUrl?: string;
  darkTheme?: boolean;
}

export const ReviewerAvatar: React.FC<ReviewerAvatarProps> = ({
  name,
  avatarUrl,
  darkTheme = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const initials = name
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  if (avatarUrl && !imgFailed) {
    return (
      <div className="w-10 h-10 rounded-full overflow-hidden shrink-0 bg-slate-200">
        <img
          src={avatarUrl}
          alt={`Foto profilo di ${name}`}
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 select-none ${
        darkTheme ? 'bg-slate-700 text-slate-100' : 'bg-slate-200 text-slate-800'
      }`}
    >
      {initials || 'G'}
    </div>
  );
};
