"use client";

import { useEffect, useMemo } from "react";
import { Instance, Instances, MeshReflectorMaterial } from "@react-three/drei";
import type { SceneRack } from "@/lib/rack-filter";
import type { RoomAppearance } from "@/lib/room-appearance";
import { ROOM_HEIGHT, TILE, rackHeight } from "./constants";
import { coldAisleTiles, floorPlanRect, roomRect, type Bounds, type PlacedRack } from "./layout";
import { returnGrille, ceilingTexture, floorLightTexture, wallPanelTexture, floorBumpTexture, floorTileTexture, perforatedTileTexture, repeated, wallpaperTexture } from "./textures";
import { useImageTexture } from "./use-image-texture";
import { ceilingLights } from "./ceiling-lights";
import { useLabelTexture } from "./use-label-texture";

// Room temperature on the back wall near the ceiling; red when above the
// alert threshold. Manual reading from the daily audit, not live.
function TempLabel({ temp, x, z, height = ROOM_HEIGHT }: { temp: { tempC: number; thresholdC: number | null }; x: number; z: number; height?: number }) {
    const over = temp.thresholdC != null && temp.tempC > temp.thresholdC;
    const text = `${temp.tempC.toFixed(1)} °C${temp.thresholdC != null ? ` / max ${temp.thresholdC} °C` : ""}`;
    const tex = useLabelTexture(text, over ? "#b91c1c" : "rgba(15,23,42,0.85)", "#f8fafc", 512, 64);
    if (!tex) return null;
    return (
        <mesh position={[x, height - 0.45, z]}>
            <planeGeometry args={[1.2, 0.15]} />
            <meshBasicMaterial map={tex} toneMapped={false} />
        </mesh>
    );
}

const WALL_REPEAT = 1; // metres per wallpaper repeat (tile mode)

// Four inward-facing walls + ceiling. Front faces only, so the camera still
// sees into the room from outside (same as the old back-side box).
function Walls({ r, dark, appearance, height = ROOM_HEIGHT }: { r: ReturnType<typeof roomRect>; dark: boolean; appearance: RoomAppearance; height?: number }) {
    const w = r.x1 - r.x0;
    const d = r.z1 - r.z0;
    const cx = (r.x0 + r.x1) / 2;
    const cz = (r.z0 + r.z1) / 2;
    const custom = useImageTexture(appearance.wallpaper === "custom" ? appearance.wallpaperPath : null);
    const base = appearance.wallpaper === "custom" ? custom : appearance.wallpaper === "none" ? wallPanelTexture() : wallpaperTexture(appearance.wallpaper);
    const ceiling = useMemo(() => repeated(ceilingTexture(), w / TILE, d / TILE), [w, d]);
    useEffect(() => () => ceiling.dispose(), [ceiling]);
    const stretch = appearance.wallpaper === "custom" && appearance.wallpaperMode === "stretch";

    const walls = useMemo(() => [
        { len: w, pos: [cx, height / 2, r.z0] as const, rot: 0 },
        { len: w, pos: [cx, height / 2, r.z1] as const, rot: Math.PI },
        { len: d, pos: [r.x0, height / 2, cz] as const, rot: Math.PI / 2 },
        { len: d, pos: [r.x1, height / 2, cz] as const, rot: -Math.PI / 2 },
    ], [w, d, cx, cz, r.x0, r.x1, r.z0, r.z1, height]);
    const maps = useMemo(
        () => (base ? walls.map((wall) => (stretch ? repeated(base, 1, 1) : appearance.wallpaper === "none" ? repeated(base, Math.max(1, Math.round(wall.len / 1.2)), 1) : repeated(base, wall.len / WALL_REPEAT, height / WALL_REPEAT))) : null),
        [base, stretch, walls, height, appearance.wallpaper],
    );
    useEffect(() => () => maps?.forEach((t) => t.dispose()), [maps]);

    const plain = dark ? "#747d86" : "#d9dde0";
    const tint = dark ? "#8f99a8" : "#ffffff"; // darkens the finish in dark mode
    return (
        <>
            {walls.map((wall, i) => (
                <group key={i} position={[...wall.pos]} rotation-y={wall.rot}>
                    <mesh receiveShadow>
                        <planeGeometry args={[wall.len, height]} />
                        {/* Keyed: three only compiles the map shader path when the
                            material is created, so plain <-> textured needs a new one. */}
                        <meshStandardMaterial key={maps ? "map" : "plain"} color={maps ? tint : plain} map={maps?.[i] ?? null} roughness={0.9} />
                    </mesh>
                    <mesh position={[0, -height / 2 + 0.095, 0.002]}>
                        <planeGeometry args={[wall.len, 0.19]} />
                        <meshStandardMaterial color="#293942" metalness={0.52} roughness={0.46} />
                    </mesh>
                    <mesh position={[0, height / 2 - 0.17, 0.002]}>
                        <planeGeometry args={[wall.len, 0.12]} />
                        <meshStandardMaterial color="#354751" metalness={0.55} roughness={0.4} />
                    </mesh>
                    <mesh position={[0, height / 2 - 0.21, 0.004]}>
                        <planeGeometry args={[wall.len, 0.018]} />
                        <meshStandardMaterial color="#769397" emissive={appearance.lightColor ?? "#a2ebe6"} emissiveIntensity={appearance.lightBrightness * 1.7} />
                    </mesh>
                </group>
            ))}
            <mesh position={[cx, height, cz]} rotation-x={Math.PI / 2}>
                <planeGeometry args={[w, d]} />
                <meshStandardMaterial color={tint} map={ceiling} roughness={0.83} metalness={0.11} />
            </mesh>
        </>
    );
}

function CableTrays({ placed, height, manual }: { height: number; manual: boolean; placed: PlacedRack<SceneRack>[] }) {
    const rows = useMemo(() => {
        const byRow = new Map<string, PlacedRack<SceneRack>[]>();
        for (const p of placed) {
            const key = (manual ? "" : p.row) + ":" + p.z.toFixed(3);
            const list = byRow.get(key) ?? [];
            list.push(p);
            byRow.set(key, list);
        }
        return [...byRow.values()].filter((list) => !manual || list.length > 1).map((list) => {
            const xs = list.map((p) => p.x);
            return {
                z: list[0].z,
                x0: Math.min(...xs) - 0.4,
                x1: Math.max(...xs) + 0.4,
                y: Math.max(...list.map((p) => rackHeight(p.rack.totalU || 42))) + 0.35,
            };
        }).filter((row) => row.y + 0.08 < height);
    }, [placed, height, manual]);

    return (
        <>
            {rows.map((r, i) => {
                const len = r.x1 - r.x0;
                const cx = (r.x0 + r.x1) / 2;
                const rungs = Math.max(2, Math.floor(len / 0.25));
                return (
                    <group key={i} position={[cx, r.y, r.z]}>
                        {[-0.15, 0.15].map((dz) => (
                            <mesh key={dz} position={[0, 0, dz]} castShadow>
                                <boxGeometry args={[len, 0.05, 0.01]} />
                                <meshStandardMaterial color="#9aa1a8" metalness={0.75} roughness={0.5} />
                            </mesh>
                        ))}
                        <Instances key={rungs} limit={rungs}>
                            <boxGeometry args={[0.012, 0.01, 0.3]} />
                            <meshStandardMaterial color="#7c858d" metalness={0.75} roughness={0.5} />
                            {Array.from({ length: rungs }, (_, k) => (
                                <Instance key={k} position={[-len / 2 + (k + 0.5) * (len / rungs), -0.02, 0]} />
                            ))}
                        </Instances>
                        {[-len / 2 + 0.05, len / 2 - 0.05].map((x) => (
                            <mesh key={x} position={[x, (height - r.y) / 2, 0]}>
                                <cylinderGeometry args={[0.006, 0.006, height - r.y, 6]} />
                                <meshStandardMaterial color="#6b7280" metalness={0.8} roughness={0.3} />
                            </mesh>
                        ))}
                    </group>
                );
            })}
        </>
    );
}

export function Room({ cutaway = false, placed, b, floorPlanUrl, dark, reflections, temp, appearance, exactBounds = false, roomHeight = ROOM_HEIGHT }: {
    cutaway?: boolean;
    exactBounds?: boolean;
    roomHeight?: number;
    placed: PlacedRack<SceneRack>[];
    b: Bounds;
    floorPlanUrl: string | null;
    dark: boolean;
    reflections: boolean;
    temp: { tempC: number; thresholdC: number | null } | null;
    appearance: RoomAppearance;
}) {
    const r = exactBounds ? { x0: b.minX, x1: b.maxX, z0: b.minZ, z1: b.maxZ } : roomRect(b);
    const w = r.x1 - r.x0;
    const d = r.z1 - r.z0;
    const cx = (r.x0 + r.x1) / 2;
    const cz = (r.z0 + r.z1) / 2;
    const bump = useMemo(() => repeated(floorBumpTexture(), w / TILE, d / TILE), [w, d]);
    useEffect(() => () => bump.dispose(), [bump]);
    const wash = useMemo(() => repeated(floorLightTexture(), Math.max(1, Math.floor(w / 1.8)), Math.max(1, Math.floor(d / 2.4))), [w, d]);
    useEffect(() => () => wash.dispose(), [wash]);
    const reflectedLight = {
        emissiveMap: wash,
        emissive: appearance.lightColor ?? (dark ? "#adcef5" : "#f9fcff"),
        emissiveIntensity: appearance.lightBrightness * (dark ? 0.032 : 0.066),
    };
    const floorTex = useMemo(() => repeated(floorTileTexture(dark), w / TILE, d / TILE), [dark, w, d]);
    useEffect(() => () => floorTex.dispose(), [floorTex]);
    const plan = useImageTexture(floorPlanUrl);
    const planImg = plan?.image as { width: number; height: number } | undefined;
    const aspect = planImg ? planImg.width / planImg.height : 1;
    const planRect = planImg ? exactBounds ? { width: Math.min(w, d * aspect), depth: Math.min(d, w / aspect), cx, cz } : floorPlanRect(b, aspect) : null;
    const cold = useMemo(() => [...coldAisleTiles(placed)].map((k) => k.split(",").map(Number) as [number, number]), [placed]);
    const panels = useMemo(() => ceilingLights({ minX: r.x0, maxX: r.x1, minZ: r.z0, maxZ: r.z1 }), [r.x0, r.x1, r.z0, r.z1]);

    return (
        <group>
            <mesh rotation-x={-Math.PI / 2} position={[cx, 0, cz]} receiveShadow>
                <planeGeometry args={[w, d]} />
                {reflections ? (
                    <MeshReflectorMaterial
                        {...reflectedLight}
                        map={floorTex}
                        bumpMap={bump}
                        bumpScale={0.002}
                        resolution={512}
                        blur={[300, 80]}
                        mixBlur={1}
                        mixStrength={0.28}
                        mirror={0}
                        depthScale={0.6}
                        minDepthThreshold={0.4}
                        maxDepthThreshold={1.2}
                        roughness={0.65}
                        metalness={0.2}
                    />
                ) : (
                    <meshStandardMaterial {...reflectedLight} map={floorTex} bumpMap={bump} bumpScale={0.003} roughness={0.62} metalness={0.14} />
                )}
            </mesh>

            {plan && planRect ? (
                <mesh rotation-x={-Math.PI / 2} position={[planRect.cx, 0.003, planRect.cz]} receiveShadow>
                    <planeGeometry args={[planRect.width, planRect.depth]} />
                    <meshStandardMaterial map={plan} roughness={0.9} />
                </mesh>
            ) : (
                <Instances key={cold.length} limit={Math.max(1, cold.length)} receiveShadow>
                    <planeGeometry args={[TILE, TILE]} />
                    <meshStandardMaterial
                        map={perforatedTileTexture(dark)}
                        roughness={0.7}
                        emissive="#1e3a8a"
                        emissiveIntensity={0}
                    />
                    {cold.map(([ix, iz]) => (
                        <Instance key={`${ix},${iz}`} position={[ix * TILE, 0.002, iz * TILE]} rotation={[-Math.PI / 2, 0, 0]} />
                    ))}
                </Instances>
            )}

            <Walls r={r} dark={dark} appearance={appearance} height={roomHeight} />

            {!cutaway && <>
            {w >= 3.6 && d >= 2.4 && <Instances limit={panels.length} frames={1} key={`returns-${w}-${d}-${cx}-${cz}-${roomHeight}`}>
                <planeGeometry args={[0.57, 0.57]} />
                <meshStandardMaterial map={returnGrille()} roughness={0.54} metalness={0.28} />
                {panels.filter(([x], i) => x < cx && i % 2 === 0).map(([x, z]) => (
                    <Instance key={`${x},${z}`} position={[x + 0.9, roomHeight - 0.006, z]} rotation={[Math.PI / 2, 0, 0]} />
                ))}
            </Instances>}
            <Instances limit={Math.max(1, panels.length)} frames={1} key={`housings-${w}-${d}-${cx}-${cz}-${roomHeight}`}>
                <boxGeometry args={[0.36, 0.055, 1.32]} />
                <meshStandardMaterial color="#46545c" metalness={0.68} roughness={0.42} />
                {panels.map(([x, z]) => <Instance key={`${x},${z}`} position={[x, roomHeight - 0.032, z]} />)}
            </Instances>
            <Instances limit={Math.max(1, panels.length)} frames={1} key={`reflectors-${w}-${d}-${cx}-${cz}-${roomHeight}`}>
                <planeGeometry args={[0.321, 1.28]} />
                <meshStandardMaterial color="#ced5d8" metalness={0.45} roughness={0.3} emissive={appearance.lightColor ?? "#e9f2ff"} emissiveIntensity={appearance.lightBrightness * 0.36} />
                {panels.map(([x, z]) => <Instance key={`${x},${z}`} position={[x, roomHeight - 0.0605, z]} rotation={[Math.PI / 2, 0, 0]} />)}
            </Instances>
            <Instances limit={Math.max(1, panels.length * 2)} frames={1} key={`diffusers-${w}-${d}-${cx}-${cz}-${roomHeight}`}>
                <planeGeometry args={[0.105, 1.24]} />
                <meshStandardMaterial color={appearance.lightBrightness === 0 ? "#626970" : "#edf1ee"} emissive={appearance.lightColor ?? (dark ? "#c9dff2" : "#f5faff")} emissiveIntensity={appearance.lightBrightness * 1.4} />
                {panels.flatMap(([x, z]) => [-0.085, 0.085].map((dx) => <Instance key={`${x},${z},${dx}`} position={[x + dx, roomHeight - 0.061, z]} rotation={[Math.PI / 2, 0, 0]} />))}
            </Instances>

            </>}
            {temp && <TempLabel temp={temp} x={cx} z={r.z0 + 0.02} height={roomHeight} />}
            {!cutaway && <CableTrays placed={placed} height={roomHeight} manual={exactBounds} />}
        </group>
    );
}
