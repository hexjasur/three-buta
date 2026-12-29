import { OrbitControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BushView } from './BushView.jsx';

const looks = ['bloom', 'berry', 'autumn', 'green', 'dark'];

function App() {
  const [look, setLook] = useState(0);
  return (
    <Canvas shadows camera={{ position: [3, 2, 5], fov: 35 }}>
      <color attach="background" args={['#d8e3d3']} />
      <hemisphereLight args={['#d9ebff', '#5d6b35', 2.5]} />
      <directionalLight color="#fff3df" intensity={4} position={[4, 6, 2]} castShadow shadow-mapSize={[2048, 2048]} />
      {/* click the bush for the next look */}
      <BushView options={{ preset: looks[look], seed: 7 }} onClick={() => setLook((look + 1) % looks.length)} />
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[4, 64]} />
        <meshStandardMaterial color="#6f8145" />
      </mesh>
      <OrbitControls target={[0, 0.9, 0]} />
    </Canvas>
  );
}

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);
