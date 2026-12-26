import { expect, it } from "vitest";
import { hardwareProfile, profiles } from "./hardware-profile";

it("uses inventory brand first and falls back to recognizable families", () => {
    expect(hardwareProfile("Dell Inc.", "ProLiant", "server")).toBe(profiles.dell);
    expect(hardwareProfile(null, "ProLiant DL380", "server")).toBe(profiles.hpe);
    expect(hardwareProfile("Cisco Systems", "SW-1", "network")).toBe(profiles.cisco);
    expect(hardwareProfile(null, "FortiGate-100F", "network")).toBe(profiles.fortinet);
    expect(hardwareProfile("Other", "Cisco", "network")).toBeNull();
    expect(hardwareProfile("Dell", "Backup", "storage")).toBeNull();
});

it.each([
    ["Dell", "Nutanix G5", profiles.g5],
    ["Dell", "Nutanix G8", profiles.g8],
    ["Cisco", "Core Switch X930", profiles.x930],
    ["Cisco", "Firewall WatchGuard", profiles.watchguard],
    ["Cisco", "Patch Panel ICT", profiles.patch],
    ["Synology", "NVR Dahua 1", profiles.dahua],
    ["Synology", "NAS QNAP", profiles.qnap],
    ["Synology", "NAS Backup RS818", profiles.rs818],
    ["Dell", "Oracle ZFS 1", profiles.zfs],
    ["Ruijie", "Switch", profiles.ruijie],
    ["Allied Telesis", "Switch", profiles.allied],
    ["F5 Networks", "ADC", profiles.f5],
    ["APC", "UPS", profiles.apc],
] as const)("selects the illustrated family for %s / %s", (brand, name, expected) => {
    expect(hardwareProfile(brand, name, "server")).toBe(expected);
});
