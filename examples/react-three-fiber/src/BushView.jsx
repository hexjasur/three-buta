import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useRef } from 'react';
import { Bush } from 'three-buta';

/** `options` is what you would pass to `new Bush()`. Other props go to the group: position, rotation, scale, onClick. */
export function BushView({ options, ...props }) {
  const group = useRef(null), bush = useRef(null);
  const key = JSON.stringify(options); // rebuild only when the options really change
  useLayoutEffect(() => {
    const b = bush.current = new Bush(JSON.parse(key ?? '{}'));
    group.current.add(b);
    b.grow();
    return () => b.dispose();
  }, [key]);
  useFrame((_, delta) => bush.current.update(delta));
  return <group ref={group} {...props} />;
}
