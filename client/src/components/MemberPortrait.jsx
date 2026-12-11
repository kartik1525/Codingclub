import { useState } from 'react';
import ResponsivePicture from './ResponsivePicture.jsx';

export default function MemberPortrait({ member, className = '' }) {
  const [failedImage, setFailedImage] = useState(null);
  const initials = member.initials || member.name.split(/\s+/).slice(0, 2).map(word => word[0]).join('');

  return (
    <div className={className}>
      {member.image && failedImage !== member.image ? (
        <ResponsivePicture
          src={member.image}
          alt=""
          width="360"
          height="360"
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover object-[center_28%]"
          style={member.imagePosition ? { objectPosition: member.imagePosition } : undefined}
          onError={() => setFailedImage(member.image)}
        />
      ) : <span aria-hidden="true">{initials}</span>}
    </div>
  );
}
