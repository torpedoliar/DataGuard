import { PLINTH, RACK_D, U } from "./constants";
import { exhaustTexture, pduTexture } from "./textures";

export function PowerRails({ height }: { height: number }) {
    const count = Math.max(1, Math.round(height / (8 * U)));
    const pitch = height / count;
    return <group position={[0, PLINTH, -RACK_D / 2 + 0.1]} rotation-y={Math.PI}>
        {[-1, 1].map((side) => (
            <group key={side} position={[side * 0.236, 0, 0]}>
                <mesh position={[0, height / 2, 0]}>
                    <boxGeometry args={[0.042, height, 0.04]} />
                    <meshStandardMaterial color="#151922" />
                </mesh>
                <mesh position={[side * 0.019, height / 2, 0.021]}>
                    <planeGeometry args={[0.004, height]} />
                    <meshBasicMaterial color={side < 0 ? "#50bdea" : "#ffa654"} />
                </mesh>
                {Array.from({ length: count }, (_, i) => (
                    <mesh key={i} position={[0, (i + 0.5) * pitch, 0.021]}>
                        <planeGeometry args={[0.034, pitch]} />
                        <meshStandardMaterial map={pduTexture()} />
                    </mesh>
                ))}
            </group>
        ))}
    </group>;
}

export function RearPanel({ height, selected }: { height: number; selected: boolean }) {
    const h = Math.min(height * 0.88, 0.05);
    return <group rotation-y={Math.PI}>
        <mesh position={[-0.063, 0, 0.001]}>
            <planeGeometry args={[0.302, h]} />
            <meshStandardMaterial map={exhaustTexture()} />
        </mesh>
        {[0, 1].map((i) => (
            <group key={i} position={[0.123 + i * 0.063, 0, 0.006]}>
                <mesh><boxGeometry args={[0.06, h, 0.012]} /><meshStandardMaterial color="#303941" /></mesh>
                <mesh position={[-0.008, 0, 0.007]}><boxGeometry args={[0.027, 0.019, 0.004]} /><meshStandardMaterial color="#090e12" /></mesh>
                <mesh position={[0.019, 0, 0.008]}><boxGeometry args={[0.006, h * 0.73, 0.008]} /><meshBasicMaterial color={selected ? "#56f6da" : "#e3a94e"} /></mesh>
            </group>
        ))}
    </group>;
}
