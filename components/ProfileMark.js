import React, { useState } from 'react';
import { Image } from 'react-native';
import TeamBadge from './TeamBadge';

// A fan in a list: their profile photo, or their club's mark when they have
// none or it cannot be loaded.
export default function ProfileMark({ profile, size = 34 }) {
  const uri = profile?.avatar_url;
  const [failed, setFailed] = useState(null);
  if (!uri || failed === uri) return <TeamBadge teamName={profile?.my_team} size={size} />;
  return (
    <Image
      resizeMethod="resize"
      source={{ uri }}
      onError={() => setFailed(uri)}
      style={{ width: size, height: size, borderRadius: size / 2 }}
    />
  );
}
