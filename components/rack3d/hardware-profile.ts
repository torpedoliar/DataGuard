import type { DeviceKind } from "./device-kind";

type Layout = "server" | "storage" | "recorder" | "switch" | "gateway" | "power" | "patch";
function style(label: string, layout: Layout, bezel: string, trim: string, bays = 0) {
    return { label, layout, bezel, trim, bays };
}
export type HardwareProfile = ReturnType<typeof style>;

// Fixed families also bound the number of shared textures, regardless of inventory size.
export const profiles = {
    dell: style("DELL", "server", "#232d37", "#58b9fa", 12),
    r750: style("PowerEdge R750", "server", "#252930", "#48a2dd", 8),
    hpe: style("HPE", "server", "#aab4bc", "#00bf9b", 8),
    nutanix: style("NUTANIX", "server", "#222c34", "#86ce48", 8),
    g5: style("NUTANIX G5", "server", "#424950", "#98c84d", 6),
    g8: style("NUTANIX G8", "server", "#192733", "#68cd88", 8),
    cisco: style("CISCO", "switch", "#416579", "#79d8f5"),
    allied: style("ALLIED TELESIS", "switch", "#475361", "#df4958"),
    x930: style("AT x930", "switch", "#434752", "#d63445"),
    ruijie: style("RUIJIE", "switch", "#a0acb6", "#e03b3f"),
    huawei: style("HUAWEI", "switch", "#adb8bc", "#d83840"),
    mikrotik: style("MikroTik", "gateway", "#d7dbdf", "#273846"),
    fortinet: style("FORTINET", "gateway", "#e0e4e5", "#dd343e"),
    watchguard: style("WATCHGUARD", "gateway", "#b81822", "#ffac76"),
    firebox: style("Firebox M590", "gateway", "#c21623", "#e6d6cd"),
    f5: style("F5 BIG-IP", "gateway", "#272a2e", "#ed3739"),
    dahua: style("DAHUA", "recorder", "#14191e", "#db4444"),
    synology: style("Synology", "storage", "#34393b", "#94c646", 4),
    rs818: style("RS818", "storage", "#2c3033", "#94c646", 4),
    qnap: style("QNAP", "storage", "#3c424c", "#61baf2", 4),
    zfs: style("ORACLE ZFS", "storage", "#23272e", "#da3939", 4),
    apc: style("APC", "power", "#282d31", "#79ce74"),
    vertiv: style("VERTIV", "power", "#30343c", "#f18442"),
    patch: style("PATCH", "patch", "#22272b", "#b2bfd0"),
};

export function hardwareProfile(brand: string | null, name: string, kind: DeviceKind) {
    const p = profiles;
    // Some records identify the actual appliance in the name and a reseller
    // or chassis vendor in the brand. Never rewrite the inventory itself.
    if (/\bpatch[ -]?panel\b/i.test(name)) return p.patch;
    if (/\b(?:at[- ]?)?x930\b/i.test(name)) return p.x930;
    if (/\brs818(?:rp)?\b/i.test(name)) return p.rs818;
    if (/\b(?:watchguard|firebox)\b/i.test(name) || /watchguard/i.test(brand ?? "")) {
        return /\bm590\b/i.test(name) ? p.firebox : p.watchguard;
    }
    if (/\b(?:nutanix|nx-\d{3,})/i.test(name) || /nutanix/i.test(brand ?? "")) {
        return /\bg8\b/i.test(name) ? p.g8 : /\bg5\b/i.test(name) ? p.g5 : p.nutanix;
    }
    if (/\boracle\s+zfs\b/i.test(name)) return p.zfs;
    if (/\bdahua\b/i.test(name)) return p.dahua;
    if (/\bqnap\b/i.test(name)) return p.qnap;
    if (/\bbig[- ]?ip\b/i.test(name)) return p.f5;
    const value = brand?.trim() || name;
    if (/\b(dahua|dhi)\b/i.test(value)) return p.dahua;
    if (/\bsynology\b/i.test(value)) return p.synology;
    if (/\bqnap\b/i.test(value)) return p.qnap;
    if (/\b(apc|smart-ups)\b/i.test(value)) return p.apc;
    if (/\b(vertiv|liebert)\b/i.test(value) && kind === "power") return p.vertiv;
    if (kind === "server") {
        if (/\b(dell|poweredge)\b/i.test(value)) return /\br750\b/i.test(name) ? p.r750 : p.dell;
        if (/\b(hpe?|hewlett[ -]packard|proliant)\b/i.test(value)) return p.hpe;
    }
    if (kind === "network" || kind === "server") {
        if (/\b(cisco|catalyst|nexus)\b/i.test(value)) return p.cisco;
        if (/\b(fortinet|fortigate|fortiswitch)\b/i.test(value)) return p.fortinet;
        if (/\ballied[ -]?telesis\b/i.test(value)) return p.allied;
        if (/\b(ruijie|reyee|rg-)/i.test(value)) return p.ruijie;
        if (/\bhuawei\b/i.test(value)) return p.huawei;
        if (/\bmikrotik\b/i.test(value)) return p.mikrotik;
        if (/\bf5\b/i.test(value)) return p.f5;
    }
    return null;
}
