import React, { useRef, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, Sparkles } from '@react-three/drei';
import { BookOpen, Sparkles as SparkleIcon } from 'lucide-react';
import { CanvasErrorBoundary, isWebGLAvailable, useReducedMotion } from './WebGLSupport';

// Floating stylized 3D book/notebook mesh
function FloatingBook({ position, rotation, color, accentColor, speed = 1.4 }) {
  const ref = useRef(null);
  useFrame((state) => {
    if (!ref.current) return;
    ref.current.rotation.y = rotation[1] + Math.sin(state.clock.elapsedTime * 0.55 * speed) * 0.25;
  });

  return (
    <Float speed={speed} rotationIntensity={0.35} floatIntensity={0.55}>
      <group ref={ref} position={position} rotation={rotation}>
        <mesh>
          <boxGeometry args={[0.92, 1.2, 0.17]} />
          <meshStandardMaterial color={color} metalness={0.35} roughness={0.32} />
        </mesh>
        <mesh position={[0.04, 0, 0]}>
          <boxGeometry args={[0.85, 1.1, 0.13]} />
          <meshStandardMaterial color="#E2E8F0" metalness={0.05} roughness={0.8} />
        </mesh>
        <mesh position={[-0.43, 0, 0]}>
          <boxGeometry args={[0.08, 1.2, 0.18]} />
          <meshStandardMaterial color={accentColor} emissive={accentColor} emissiveIntensity={0.55} />
        </mesh>
      </group>
    </Float>
  );
}

// Floating stylized 3D pencil
function FloatingPencil({ position, rotation, speed = 1.3 }) {
  return (
    <Float speed={speed} rotationIntensity={0.5} floatIntensity={0.6}>
      <group position={position} rotation={rotation} scale={0.78}>
        {/* Shaft */}
        <mesh position={[0, 0, 0]}>
          <cylinderGeometry args={[0.09, 0.09, 1.25, 6]} />
          <meshStandardMaterial color="#F5B94C" metalness={0.25} roughness={0.38} />
        </mesh>
        {/* Tip cone */}
        <mesh position={[0, 0.78, 0]}>
          <coneGeometry args={[0.09, 0.32, 6]} />
          <meshStandardMaterial color="#F3D9B1" roughness={0.7} />
        </mesh>
        {/* Graphite point */}
        <mesh position={[0, 0.92, 0]}>
          <coneGeometry args={[0.032, 0.1, 6]} />
          <meshStandardMaterial color="#1E293B" metalness={0.4} roughness={0.4} />
        </mesh>
        {/* Ferrule */}
        <mesh position={[0, -0.68, 0]}>
          <cylinderGeometry args={[0.094, 0.094, 0.14, 12]} />
          <meshStandardMaterial color="#94A3B8" metalness={0.85} roughness={0.2} />
        </mesh>
        {/* Eraser */}
        <mesh position={[0, -0.82, 0]}>
          <cylinderGeometry args={[0.088, 0.088, 0.16, 12]} />
          <meshStandardMaterial color="#FF647C" roughness={0.75} />
        </mesh>
      </group>
    </Float>
  );
}

// Floating glowing idea light bulb
function FloatingLightBulb({ position, speed = 1.6 }) {
  const glowRef = useRef(null);
  useFrame((state) => {
    if (!glowRef.current) return;
    glowRef.current.emissiveIntensity = 0.7 + Math.sin(state.clock.elapsedTime * 2.1) * 0.28;
  });

  return (
    <Float speed={speed} rotationIntensity={0.28} floatIntensity={0.65}>
      <group position={position} scale={0.74}>
        <mesh>
          <sphereGeometry args={[0.38, 20, 20]} />
          <meshStandardMaterial
            ref={glowRef}
            color="#25C8F5"
            emissive="#25C8F5"
            emissiveIntensity={0.8}
            metalness={0.2}
            roughness={0.18}
            transparent
            opacity={0.92}
          />
        </mesh>
        <mesh position={[0, -0.44, 0]}>
          <cylinderGeometry args={[0.17, 0.14, 0.24, 12]} />
          <meshStandardMaterial color="#A78BFA" metalness={0.8} roughness={0.25} />
        </mesh>
      </group>
    </Float>
  );
}

// Floating subtle geometric knowledge crystal
function FloatingCrystal({ position, speed = 1.1 }) {
  const ref = useRef(null);
  useFrame((_, delta) => {
    if (ref.current) {
      ref.current.rotation.x += delta * 0.4;
      ref.current.rotation.y += delta * 0.55;
    }
  });
  return (
    <Float speed={speed} rotationIntensity={0.3} floatIntensity={0.5}>
      <mesh ref={ref} position={position}>
        <octahedronGeometry args={[0.3, 0]} />
        <meshStandardMaterial
          color="#19C995"
          emissive="#19C995"
          emissiveIntensity={0.45}
          metalness={0.6}
          roughness={0.2}
        />
      </mesh>
    </Float>
  );
}

// Central holographic AI knowledge core with orbital rings
function KnowledgeCore() {
  const groupRef = useRef(null);
  const ring1Ref = useRef(null);
  const ring2Ref = useRef(null);

  useFrame((state, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.25;
      groupRef.current.rotation.x += (state.pointer.y * 0.24 - groupRef.current.rotation.x) * 0.06;
      groupRef.current.position.x += (state.pointer.x * 0.26 - groupRef.current.position.x) * 0.06;
    }
    if (ring1Ref.current) ring1Ref.current.rotation.z += delta * 0.45;
    if (ring2Ref.current) ring2Ref.current.rotation.x -= delta * 0.35;
  });

  return (
    <group ref={groupRef}>
      <mesh>
        <icosahedronGeometry args={[0.84, 1]} />
        <meshStandardMaterial
          color="#8055F6"
          emissive="#6841DC"
          emissiveIntensity={0.65}
          metalness={0.72}
          roughness={0.18}
        />
      </mesh>
      <mesh scale={1.19}>
        <icosahedronGeometry args={[0.84, 1]} />
        <meshBasicMaterial color="#25C8F5" wireframe transparent opacity={0.42} />
      </mesh>
      <mesh ref={ring1Ref} rotation={[Math.PI / 2.6, 0.2, 0]}>
        <torusGeometry args={[1.48, 0.03, 14, 56]} />
        <meshStandardMaterial color="#25C8F5" emissive="#25C8F5" emissiveIntensity={0.85} />
      </mesh>
      <mesh ref={ring2Ref} rotation={[Math.PI / 3.2, -0.7, 0.5]}>
        <torusGeometry args={[1.78, 0.019, 14, 56]} />
        <meshStandardMaterial color="#A78BFA" emissive="#8055F6" emissiveIntensity={0.75} />
      </mesh>
    </group>
  );
}

// Futuristic non-WebGL fallback (used if reduced motion or no WebGL)
const StaticHeroFallback = ({ height = 220 }) => (
  <div
    style={{
      width: '100%',
      height: `${height}px`,
      borderRadius: '20px',
      background: 'radial-gradient(circle at 50% 45%, rgba(128,85,246,0.32), rgba(37,200,245,0.12) 55%, transparent 78%)',
      border: '1px solid rgba(167,139,250,0.25)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '0.75rem',
      position: 'relative',
      overflow: 'hidden'
    }}
  >
    <div
      style={{
        width: '84px',
        height: '84px',
        borderRadius: '26px',
        background: 'var(--grad-ai)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: '0 0 40px rgba(128,85,246,0.45)',
        transform: 'rotate(-8deg)'
      }}
    >
      <BookOpen size={38} color="#fff" />
    </div>
    <span style={{ fontSize: '0.76rem', color: 'var(--cyan)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
      <SparkleIcon size={13} /> StudyHub AI Space
    </span>
  </div>
);

export const HeroScene3D = ({ height = 220 }) => {
  const reducedMotion = useReducedMotion();
  const webglOk = useMemo(() => isWebGLAvailable(), []);

  if (reducedMotion || !webglOk) {
    return <StaticHeroFallback height={height} />;
  }

  return (
    <CanvasErrorBoundary fallback={<StaticHeroFallback height={height} />}>
      <div
        aria-hidden="true"
        style={{
          width: '100%',
          height: `${height}px`,
          borderRadius: '20px',
          overflow: 'hidden',
          position: 'relative'
        }}
      >
        <Canvas
          camera={{ position: [0, 0.2, 5.2], fov: 44 }}
          dpr={[1, 1.5]}
          gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
        >
          <ambientLight intensity={0.65} />
          <pointLight position={[5, 4, 5]} intensity={2.2} color="#25C8F5" />
          <pointLight position={[-5, -2, 4]} intensity={1.9} color="#8055F6" />

          <KnowledgeCore />

          <FloatingBook position={[-2.2, 0.3, -0.4]} rotation={[0.2, 0.5, -0.15]} color="#1B2540" accentColor="#25C8F5" speed={1.2} />
          <FloatingBook position={[2.25, -0.32, -0.35]} rotation={[-0.15, -0.45, 0.2]} color="#2E1A5E" accentColor="#A78BFA" speed={1.45} />
          <FloatingPencil position={[-1.55, -0.9, 0.45]} rotation={[0.25, 0.35, -0.9]} speed={1.35} />
          <FloatingLightBulb position={[1.5, 0.92, 0.3]} speed={1.6} />
          <FloatingCrystal position={[0.0, 1.48, -0.7]} speed={1.15} />

          <Sparkles count={36} scale={6.2} size={2} speed={0.32} color="#25C8F5" opacity={0.62} />
        </Canvas>
      </div>
    </CanvasErrorBoundary>
  );
};

export default HeroScene3D;
