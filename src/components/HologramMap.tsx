import { useMemo, useRef, useState, useEffect, Suspense } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Sphere, Line, CameraControls, Html, useTexture } from "@react-three/drei";
import * as THREE from "three";
import { Flag, Search, ArrowRight, AlertCircle, Info, Building, Mountain, Waves, Leaf, Snowflake } from "lucide-react";
import { cn } from "../lib/utils";
import { type GameNode, nodes } from "../gameData";

const RADIUS = 15;

function getPointOnSphere(x: number, y: number, radius = RADIUS) {
  // map x 0-100 to 98E to 120E (China region)
  const lon = 98 + (x / 100) * 22;
  // map y 0-100 to 38N to 24N (y=0 is Yan'an 38N, y=100 is Ruijin 24N roughly)
  const lat = 38 - (y / 100) * 14;

  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);

  return new THREE.Vector3(
    -(radius * Math.sin(phi) * Math.cos(theta)),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
}

function HolographicEarth() {
  const earthTexture = useTexture("https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg");
  const bumpTexture = useTexture("https://unpkg.com/three-globe/example/img/earth-topology.png");
  
  return (
    <group>
      {/* Base satellite sphere */}
      <Sphere args={[RADIUS, 64, 64]}>
        <meshStandardMaterial 
          map={earthTexture}
          bumpMap={bumpTexture}
          bumpScale={0.5}
          color="white"
          roughness={0.7}
          metalness={0.1}
        />
      </Sphere>
      
      {/* Thin atmospheric halo */}
      <Sphere args={[RADIUS * 1.01, 32, 32]}>
        <meshBasicMaterial color="#88bbee" transparent opacity={0.15} side={THREE.BackSide} />
      </Sphere>
    </group>
  );
}



function Scene({ visited, currentId, scouted, onHoverNode, isGameOver, edgeComponents, hasStarted, onStart }: any) {
  const controlsRef = useRef<any>(null);
  const chinaCenter = useMemo(() => getPointOnSphere(50, 50, RADIUS), []);

  useEffect(() => {
    if (controlsRef.current) {
      if (hasStarted) {
        // Zoom in to the current active node
        const currentNode = nodes[currentId];
        const currentPos = getPointOnSphere(currentNode.x, currentNode.y, RADIUS);
        
        // Add a slight offset so the node is slightly below center to make room for UI
        const lookAtTarget = currentPos.clone();
        
        // Position camera closer to surface
        const camPos = currentPos.clone().normalize().multiplyScalar(RADIUS * 1.25);
        controlsRef.current.setLookAt(
          camPos.x, camPos.y, camPos.z,
          lookAtTarget.x, lookAtTarget.y, lookAtTarget.z,
          true
        );
      } else {
        // Zoomed out, looking at earth
        const startCamPos = chinaCenter.clone().normalize().multiplyScalar(RADIUS * 2.5);
        controlsRef.current.setLookAt(
          startCamPos.x, startCamPos.y, startCamPos.z,
          0, 0, 0,
          false
        );
      }
    }
  }, [hasStarted, currentId, chinaCenter]);

  useFrame((state, delta) => {
    if (!hasStarted && controlsRef.current) {
      // Rotate slowly but allow user interaction
      controlsRef.current.azimuthAngle += delta * 0.05;
    }
  });

  return (
    <>
      <color attach="background" args={["#000000"]} />
      <ambientLight intensity={0.8} />
      <directionalLight position={[20, 10, 30]} intensity={1.2} />
      <directionalLight position={[-10, 5, -20]} intensity={0.5} color="#88bbee" />
      
      <Suspense fallback={null}>
        <group>
          <HolographicEarth />

          {edgeComponents}

          {Object.values(nodes).map((node) => {
            const isCurrent = currentId === node.id;
            const isVisited = visited.has(node.id);
            const isNeighbor = nodes[currentId].neighbors.includes(node.id);
            const isVisible = isVisited || isCurrent || isNeighbor || node.id === "l9";
            
            if (!isVisible) return null;

            const pos = getPointOnSphere(node.x, node.y);

            // Orient the marker to point outwards from the center of the sphere
            const quaternion = new THREE.Quaternion().setFromUnitVectors(
              new THREE.Vector3(0, 1, 0),
              pos.clone().normalize()
            );

            return (
              <group key={node.id} position={pos} quaternion={quaternion}>
                {/* Red dot marker */}
                <mesh position={[0, 0, 0]}>
                  <sphereGeometry args={[isCurrent ? 0.15 : 0.08, 16, 16]} />
                  <meshBasicMaterial color={isCurrent ? "#ef4444" : isVisited ? "#b91c1c" : isNeighbor ? "#eab308" : "#64748b"} />
                </mesh>

                {/* HTML Label */}
                <Html zIndexRange={[100, 0]} distanceFactor={4} position={[0, 0.1, 0]}>
                  <div 
                    className={cn(
                      "cursor-pointer transform -translate-x-1/2 -translate-y-full flex flex-col items-center transition-all duration-300 pointer-events-auto",
                      isNeighbor ? "hover:scale-110 hover:-translate-y-[120%]" : ""
                    )}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!hasStarted) {
                        if (node.id === "l0") onStart();
                        return;
                      }
                      if (isNeighbor && !isGameOver) onHoverNode(node.id);
                    }}
                  >
                    {!hasStarted && node.id === "l0" && (
                      <div className="mb-2 whitespace-nowrap px-2 py-1 bg-red-600 animate-bounce text-white font-black text-[10px] rounded shadow-lg before:content-[''] before:absolute before:top-full before:left-1/2 before:-translate-x-1/2 before:border-[6px] before:border-transparent before:border-t-red-600">
                         点击出发！
                      </div>
                    )}
                    <div className={cn(
                      "px-1.5 py-0.5 whitespace-nowrap text-[12px] font-bold transition-all",
                      isCurrent && hasStarted ? "text-[#ff3333] drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] scale-110" : 
                      isNeighbor && hasStarted ? "text-[#ffaa00] drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] animate-pulse" : 
                      (!hasStarted && node.id === "l0") ? "text-[#ff3333] drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] scale-110" :
                      "text-slate-100 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] opacity-90"
                    )}>
                      <div className="flex items-center gap-1">
                        {node.terrain === "city" && <Building className="w-3 h-3 text-slate-300" />}
                        {node.terrain === "mountain" && <Mountain className="w-3 h-3 text-slate-300" />}
                        {node.terrain === "river" && <Waves className="w-3 h-3 text-blue-300" />}
                        {node.terrain === "grassland" && <Leaf className="w-3 h-3 text-emerald-300" />}
                        {node.terrain === "snow" && <Snowflake className="w-3 h-3 text-cyan-200" />}
                        {node.name}
                      </div>
                    </div>
                  </div>
                </Html>
              </group>
            );
          })}
        </group>
      </Suspense>

      <CameraControls 
        makeDefault
        ref={controlsRef}
        minDistance={RADIUS * 1.05}
        maxDistance={RADIUS * 4}
        maxPolarAngle={Math.PI / 1.5}
      />
    </>
  );
}

export function HologramMap({ 
  visited, 
  currentId, 
  scouted, 
  onHoverNode, 
  isGameOver,
  hasStarted,
  onStart,
}: { 
  visited: Set<string>; 
  currentId: string; 
  scouted: Set<string>; 
  onHoverNode: (id: string | null) => void;
  isGameOver: boolean;
  hasStarted: boolean;
  onStart: () => void;
}) {
  const edgeComponents = useMemo(() => {
    const edges: JSX.Element[] = [];
    Object.values(nodes).forEach((n) => {
      n.neighbors.forEach((neighborId) => {
        const target = nodes[neighborId];
        const isCompleted = visited.has(n.id) && visited.has(target.id);
        const isActiveContext = currentId === n.id || currentId === target.id;
        
        const p1 = getPointOnSphere(n.x, n.y);
        const p2 = getPointOnSphere(target.x, target.y);
        
        // Create an arc between p1 and p2 instead of a straight line
        const midPoint = p1.clone().add(p2).multiplyScalar(0.5).normalize().multiplyScalar(RADIUS + 0.5);
        const curve = new THREE.QuadraticBezierCurve3(p1, midPoint, p2);
        const points = curve.getPoints(20);

        edges.push(
          <Line
            key={`${n.id}-${target.id}`}
            points={points}
            color={isCompleted ? "#f97316" : isActiveContext ? "#cbd5e1" : "#475569"}
            lineWidth={isCompleted ? 3 : isActiveContext ? 2 : 1.5}
            transparent
            opacity={isCompleted ? 0.9 : 0.6}
            dashed={!isCompleted}
            dashSize={0.5}
            dashScale={1}
            gapSize={0.5}
          />
        );
      });
    });
    return edges;
  }, [visited, currentId]);

  return (
    <div className="absolute inset-0 bg-black">
      <Canvas camera={{ position: [0, 0, RADIUS * 2.5], fov: 45 }}>
        <Scene 
          visited={visited}
          currentId={currentId}
          scouted={scouted}
          onHoverNode={onHoverNode}
          isGameOver={isGameOver}
          edgeComponents={edgeComponents}
          hasStarted={hasStarted}
          onStart={onStart}
        />
      </Canvas>
    </div>
  );
}
