import React, { useEffect, useState } from 'react';
import { Image, ImageProps, ImageStyle, StyleProp } from 'react-native';

/** Image that moves on to the next address when one fails (e.g. a crop the site never generated). */
export default function Photo({ uri, fallback, style, ...rest }: Omit<ImageProps, 'source'> & { uri: string; fallback?: string[]; style?: StyleProp<ImageStyle> }) {
  const all = [uri, ...(fallback ?? [])].filter(Boolean);
  const [i, setI] = useState(0);
  useEffect(() => setI(0), [uri]);
  return <Image {...rest} source={{ uri: all[Math.min(i, all.length - 1)] }} style={style} onError={() => setI(k => (k < all.length - 1 ? k + 1 : k))} />;
}
