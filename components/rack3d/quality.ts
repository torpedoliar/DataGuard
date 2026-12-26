export type Quality = "high" | "medium" | "low";
export type QualitySetting = "auto" | Quality;

export const QUALITY_SETTINGS: QualitySetting[] = ["auto", "high", "medium", "low"];

export const QUALITY_LABELS: Record<QualitySetting, string> = {
    auto: "Auto",
    high: "High: soft shadows, AO, bloom",
    medium: "Medium: shadows, bloom",
    low: "Low: no shadows or effects",
};

export const PRESETS: Record<Quality, {
    shadows: boolean; softShadows: boolean; ao: boolean; bloom: boolean; dof: boolean; reflections: boolean; dpr: [number, number];
}> = {
    high: { shadows: true, softShadows: true, ao: true, bloom: true, dof: false, reflections: true, dpr: [1, 2] },
    medium: { shadows: true, softShadows: false, ao: false, bloom: true, dof: false, reflections: false, dpr: [1, 1.5] },
    low: { shadows: false, softShadows: false, ao: false, bloom: false, dof: false, reflections: false, dpr: [1, 1] },
};

// Renderer-string heuristic instead of detect-gpu (which downloads its
// benchmark table from a CDN — unavailable on the intranet).
const DISCRETE_GPU = /nvidia|geforce|quadro|radeon rx|radeon pro|arc a\d/i;
// CPU rasterisers (no GPU driver, RDP sessions, VMs): even Medium stutters.
const SOFTWARE_GPU = /swiftshader|llvmpipe|softpipe|basic render driver/i;

export function initialQuality(renderer: string, isMobile: boolean): Quality {
    if (isMobile || SOFTWARE_GPU.test(renderer)) return "low";
    return DISCRETE_GPU.test(renderer) ? "high" : "medium";
}

export const resolveQuality = (setting: QualitySetting, auto: Quality): Quality => (setting === "auto" ? auto : setting);

export const parseQualitySetting = (value: string | null): QualitySetting =>
    QUALITY_SETTINGS.includes(value as QualitySetting) ? (value as QualitySetting) : "auto";

// Measure only consecutive moving frames. The demand loop also wakes for
// LEDs while stationary, so wall-clock FPS would punish an idle scene.
export function motionSampler() {
    let seconds = 0, frames = 0, fastWindows = 0;
    return (moving: boolean, dt: number, scale: number) => {
        if (!moving || dt <= 0 || dt > 0.35) return scale;
        seconds += dt;
        frames++;
        if (seconds < 0.8 || frames < 6) return scale;
        const fps = frames / seconds;
        seconds = frames = 0;
        fastWindows = fps > 48 ? fastWindows + 1 : 0;
        if (fps < 30) return Math.max(0.625, scale - 0.125);
        if (fastWindows >= 3) {
            fastWindows = 0;
            return Math.min(1, scale + 0.125);
        }
        return scale;
    };
}

export type RackDetail = "near" | "mid" | "far";

// Metres from the cabinet centre. Different entry/exit distances prevent
// oscillation while orbiting along a threshold.
export function rackDetail(distance: number, previous: RackDetail, quality: Quality, dense: boolean): RackDetail {
    const near = (quality === "high" ? 3.4 : quality === "medium" ? 2.35 : 1.65) * (dense ? 0.72 : 1);
    const far = dense ? 3.5 : quality === "low" ? 4.5 : 7;
    if (distance < near + (previous === "near" ? 0.35 : 0)) return "near";
    if (distance > far - (previous === "far" ? 0.6 : 0)) return "far";
    return "mid";
}
