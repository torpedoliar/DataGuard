"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { SLIDE } from "./constants";
import type { SceneRack } from "@/lib/rack-filter";
import type { PlacedRack } from "./layout";
import { buildCables } from "./cable-route";
import { ScreenHtml as Html } from "./screen-html";
import type { Vec3 } from "./cable-route";

// Polyline with small rounded bends, so tubes don't kink at the corners.
function rounded(points: Vec3[], radius = 0.025) {
    const v = points.map((p) => new THREE.Vector3(...p));
    const path = new THREE.CurvePath<THREE.Vector3>();
    let from = v[0];
    for (let i = 1; i < v.length - 1; i++) {
        const inDir = v[i].clone().sub(v[i - 1]);
        const outDir = v[i + 1].clone().sub(v[i]);
        const k = Math.min(radius, inDir.length() / 2, outDir.length() / 2);
        const p0 = v[i].clone().sub(inDir.normalize().multiplyScalar(k));
        const p1 = v[i].clone().add(outDir.normalize().multiplyScalar(k));
        path.add(new THREE.LineCurve3(from, p0));
        path.add(new THREE.QuadraticBezierCurve3(p0, v[i], p1));
        from = p1;
    }
    path.add(new THREE.LineCurve3(from, v[v.length - 1]));
    return path;
}

// Cache both end poses. Three interpolates vertices on the GPU while the
// device slides, avoiding a scene traversal and new tubes on every frame.
export function AnimatedCables({ retract, tracedPortId, placed, selectedDeviceId, peerDeviceId }: {
    retract: boolean; tracedPortId?: number | null; placed: PlacedRack<SceneRack>[];
    selectedDeviceId: number | null; peerDeviceId: number | null;
}) {
    const meshes = useRef(new Map<string, THREE.Mesh>());
    const slide = useRef({ id: selectedDeviceId, value: 0 });
    const { cables, geos } = useMemo(() => {
        const ids = [selectedDeviceId, peerDeviceId];
        const cables = buildCables(placed, ids, null).cables;
        const extended = buildCables(placed, ids, selectedDeviceId).cables;
        const geos = cables.map((c, i) => {
            const segments = Math.max(32, c.points.length * 8);
            const tube = new THREE.TubeGeometry(rounded(c.points), segments, 0.0035, 5);
            const end = new THREE.TubeGeometry(rounded(extended[i].points), segments, 0.0035, 5);
            tube.morphAttributes.position = [end.attributes.position];
            tube.morphAttributes.normal = [end.attributes.normal];
            return tube;
        });
        return { cables, geos };
    }, [placed, selectedDeviceId, peerDeviceId]);
    useFrame((_, dt) => {
        const state = slide.current;
        if (state.id !== selectedDeviceId) {
            state.id = selectedDeviceId;
            state.value = 0;
        }
        const target = retract ? 0 : SLIDE;
        state.value = THREE.MathUtils.damp(state.value, target, 10, dt);
        for (const mesh of meshes.current.values()) {
            if (mesh.morphTargetInfluences) mesh.morphTargetInfluences[0] = state.value / SLIDE;
        }
    });
    useEffect(() => () => geos.forEach((g) => g.dispose()), [geos]);

    return (
        <>
            {cables.map((c, i) => (
                <group key={c.key}>
                    <mesh ref={(mesh) => {
                        if (mesh) meshes.current.set(c.key, mesh);
                        else meshes.current.delete(c.key);
                    }} args={[geos[i]]} raycast={() => null}>
                        {tracedPortId == null ? (
                            <meshStandardMaterial color={c.color} emissive={c.color} emissiveIntensity={0.06} roughness={0.5} />
                        ) : c.key === String(tracedPortId) ? (
                            <meshStandardMaterial color="#74ffe2" emissive="#38f2be" emissiveIntensity={1.8} roughness={0.36} />
                        ) : (
                            <meshBasicMaterial color={c.color} transparent opacity={0.16} depthWrite={false} />
                        )}
                    </mesh>
                    {c.label && (
                        <Html position={c.points[c.points.length - 1]} center style={{ pointerEvents: "none" }} zIndexRange={[30, 0]}>
                            <div className="whitespace-nowrap rounded bg-black/75 px-1.5 py-0.5 text-[10px] text-white">{c.label}</div>
                        </Html>
                    )}
                </group>
            ))}
        </>
    );
}
