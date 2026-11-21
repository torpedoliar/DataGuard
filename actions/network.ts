"use server";

import { db } from "@/db";
import { vlans, networkPorts, devices } from "@/db/schema";
import { and, eq, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { logAudit } from "@/lib/audit";
import { isUniqueViolation } from "@/lib/db-errors";
import { requireActiveSiteAction, requireActiveSiteAdminAction } from "@/lib/action-auth";
import * as XLSX from "xlsx";
import { PORT_IMPORT_COLUMNS, parseNetworkPortImportRows } from "@/lib/network-port-import";
import { normalizeFaceplateConfig, type FaceplateConfigInput } from "@/lib/faceplate";

/**
 * Rejects a faceplate slot override the device's configured layout cannot
 * display. The faceplate draws slots 1..(portCount + uplinkCount); anything
 * outside that range would persist as a permanent "Unmapped" port.
 * null/undefined means "no override / keep as-is" and is always allowed.
 */
function assertFaceplateSlotInRange(
    portIndex: number | null | undefined,
    faceplate: { faceplatePortCount: number | null; faceplateUplinkCount: number | null },
) {
    if (portIndex === null || portIndex === undefined) return;
    const maxSlot = (faceplate.faceplatePortCount ?? 0) + (faceplate.faceplateUplinkCount ?? 0);
    if (maxSlot === 0) {
        throw new Error("Perangkat ini belum memiliki layout faceplate; slot tidak bisa diatur.");
    }
    if (!Number.isInteger(portIndex) || portIndex < 1 || portIndex > maxSlot) {
        throw new Error(`Nomor slot ${portIndex} di luar layout faceplate perangkat (slot 1-${maxSlot}).`);
    }
}

// --- VLAN ACTIONS ---

export async function getVlans() {
    const auth = await requireActiveSiteAction();
    if (!auth.ok) return [];

    return await db.select().from(vlans).where(eq(vlans.siteId, auth.activeSiteId)).orderBy(vlans.vlanId);
}

export async function addVlan(data: { vlanId: number, name: string, subnet?: string, description?: string }) {
    const auth = await requireActiveSiteAdminAction();
    if (!auth.ok) throw new Error(auth.message);

    try {
        await db.insert(vlans).values({
            siteId: auth.activeSiteId,
            vlanId: data.vlanId,
            name: data.name,
            subnet: data.subnet || null,
            description: data.description || null,
        });
        await logAudit({ action: "CREATE", entity: "vlan", entityName: data.name, detail: `ID: ${data.vlanId}, Subnet: ${data.subnet || '-'}` });
    } catch (error: unknown) {
        if (isUniqueViolation(error)) {
            throw new Error("Nomor VLAN ID ini sudah digunakan. Silakan masukkan ID lain.");
        }
        throw new Error("Gagal menyimpan VLAN ke database. Silakan coba lagi.");
    }

    revalidatePath("/admin/network");
}

export async function updateVlan(id: number, data: { name: string, subnet?: string, description?: string }) {
    const auth = await requireActiveSiteAdminAction();
    if (!auth.ok) throw new Error(auth.message);

    try {
        await db.update(vlans)
            .set({
                name: data.name,
                subnet: data.subnet || null,
                description: data.description || null,
            })
            .where(and(eq(vlans.id, id), eq(vlans.siteId, auth.activeSiteId)));
        await logAudit({ action: "UPDATE", entity: "vlan", entityId: id, entityName: data.name, detail: `Subnet: ${data.subnet || '-'}` });
    } catch (error) {
        throw new Error("Gagal memperbarui VLAN. Silakan coba lagi nanti.");
    }

    revalidatePath("/admin/network");
}

export async function deleteVlan(id: number) {
    const auth = await requireActiveSiteAdminAction();
    if (!auth.ok) throw new Error(auth.message);

    try {
        await db.delete(vlans).where(and(eq(vlans.id, id), eq(vlans.siteId, auth.activeSiteId)));
        await logAudit({ action: "DELETE", entity: "vlan", entityId: id });
        revalidatePath("/admin/network");
    } catch (error) {
        throw new Error("Gagal menghapus VLAN. Mungkin masih digunakan oleh port jaringan.");
    }
}

// --- PORT ACTIONS ---

export async function getPortsByDevice(deviceId: number) {
    const auth = await requireActiveSiteAction();
    if (!auth.ok) return [];

    const [device] = await db
        .select({ id: devices.id })
        .from(devices)
        .where(and(eq(devices.id, deviceId), eq(devices.siteId, auth.activeSiteId)))
        .limit(1);

    if (!device) return [];

    return await db.select({
        id: networkPorts.id,
        deviceId: networkPorts.deviceId,
        portName: networkPorts.portName,
        portIndex: networkPorts.portIndex,
        macAddress: networkPorts.macAddress,
        ipAddress: networkPorts.ipAddress,
        portMode: networkPorts.portMode,
        vlanId: networkPorts.vlanId,
        vlanName: vlans.name,
        vlanNumber: vlans.vlanId,
        trunkVlans: networkPorts.trunkVlans,
        status: networkPorts.status,
        speed: networkPorts.speed,
        mediaType: networkPorts.mediaType,
        connectedToDeviceId: networkPorts.connectedToDeviceId,
        connectedToDeviceName: devices.name,
        connectedToPortId: networkPorts.connectedToPortId,
        connectedToPortName: sql<string>`connectedPort.port_name`,
        description: networkPorts.description,
    })
        .from(networkPorts)
        .leftJoin(vlans, eq(networkPorts.vlanId, vlans.id))
        .leftJoin(devices, eq(networkPorts.connectedToDeviceId, devices.id))
        .leftJoin(sql`network_ports as connectedPort`, eq(networkPorts.connectedToPortId, sql`connectedPort.id`))
        .where(eq(networkPorts.deviceId, deviceId))
        .orderBy(networkPorts.portName);
}

export async function addPort(data: typeof networkPorts.$inferInsert) {
    const auth = await requireActiveSiteAdminAction();
    if (!auth.ok) throw new Error(auth.message);

    const [device] = await db
        .select({
            id: devices.id,
            faceplatePortCount: devices.faceplatePortCount,
            faceplateUplinkCount: devices.faceplateUplinkCount,
        })
        .from(devices)
        .where(and(eq(devices.id, data.deviceId), eq(devices.siteId, auth.activeSiteId)))
        .limit(1);

    if (!device) throw new Error("Perangkat tidak ditemukan di site aktif.");

    assertFaceplateSlotInRange(data.portIndex, device);

    try {
        // Insert + auto-link run in one transaction, so a failure never leaves
        // the target's old back-link released with no replacement written.
        await db.transaction(async (tx) => {
            const [inserted] = await tx.insert(networkPorts).values(data).returning({ id: networkPorts.id });

            // Attempt bidirectional connection if connectedToPortId is provided
            if (data.connectedToPortId && inserted) {
                // Release the target port's previous back-link so the old peer
                // does not keep a stale one-directional pointer to it. Never
                // release the just-inserted port's own forward link.
                await tx.update(networkPorts)
                    .set({ connectedToDeviceId: null, connectedToPortId: null })
                    .where(and(
                        eq(networkPorts.connectedToPortId, data.connectedToPortId),
                        ne(networkPorts.id, inserted.id),
                    ));
                await tx.update(networkPorts)
                    .set({
                        connectedToDeviceId: data.deviceId,
                        connectedToPortId: inserted.id
                    })
                    .where(eq(networkPorts.id, data.connectedToPortId));
            }
        });
        await logAudit({ action: "CREATE", entity: "network_port", entityName: data.portName, detail: `DeviceID: ${data.deviceId}, Mode: ${data.portMode || '-'}` });
    } catch (error) {
        throw new Error("Gagal menyimpan port jaringan baru. Pastikan koneksi server stabil.");
    }

    revalidatePath("/admin/network");
    revalidatePath(`/admin/devices/${data.deviceId}/network`);
}

export async function bulkAddPorts(ports: (typeof networkPorts.$inferInsert)[]) {
    const auth = await requireActiveSiteAdminAction();
    if (!auth.ok) throw new Error(auth.message);

    if (ports.length === 0) return;

    const deviceId = ports[0].deviceId;
    if (ports.some((port) => port.deviceId !== deviceId)) throw new Error("Semua port bulk harus untuk device yang sama.");

    const [device] = await db
        .select({ id: devices.id })
        .from(devices)
        .where(and(eq(devices.id, deviceId), eq(devices.siteId, auth.activeSiteId)))
        .limit(1);

    if (!device) throw new Error("Perangkat tidak ditemukan di site aktif.");

    try {
        await db.insert(networkPorts).values(ports);
        await logAudit({
            action: "CREATE",
            entity: "network_port",
            entityName: `Bulk (${ports.length} ports)`,
            detail: `DeviceID: ${deviceId}, Ports: ${ports[0].portName}...${ports[ports.length - 1].portName}`
        });
    } catch (error) {
        throw new Error("Gagal menyimpan daftar port jaringan. Silakan periksa duplikasi nama port.");
    }

    revalidatePath("/admin/network");
    revalidatePath(`/admin/devices/${deviceId}/network`);
}

export async function downloadPortImportTemplate(deviceId: number) {
    const auth = await requireActiveSiteAdminAction();
    if (!auth.ok) throw new Error(auth.message);

    const [device] = await db
        .select({ id: devices.id, name: devices.name })
        .from(devices)
        .where(and(eq(devices.id, deviceId), eq(devices.siteId, auth.activeSiteId)))
        .limit(1);

    if (!device) throw new Error("Perangkat tidak ditemukan di site aktif.");

    const siteVlans = await db
        .select({ id: vlans.id, vlanId: vlans.vlanId, name: vlans.name })
        .from(vlans)
        .where(eq(vlans.siteId, auth.activeSiteId))
        .orderBy(vlans.vlanId);

    const workbook = XLSX.utils.book_new();
    const portsSheet = XLSX.utils.json_to_sheet([
        {
            "Port Name": "Gi1/0/1",
            "Port Index": 1,
            "MAC Address": "",
            "IP Address": "",
            "Port Mode": "Access",
            "VLAN ID": siteVlans[0]?.vlanId ?? "",
            "Allowed Trunk VLANs": "",
            Status: "Active",
            Speed: "1G",
            "Media Type": "Copper (RJ45)",
            Description: `Port ${device.name}`,
        },
        {
            "Port Name": "Te1/0/1",
            "Port Index": 25,
            "MAC Address": "",
            "IP Address": "",
            "Port Mode": "Trunk",
            "VLAN ID": "",
            "Allowed Trunk VLANs": "10,20,100-200",
            Status: "Active",
            Speed: "10G",
            "Media Type": "Fiber (SFP/SFP+)",
            Description: "Uplink",
        },
    ], { header: [...PORT_IMPORT_COLUMNS] });
    const referenceSheet = XLSX.utils.json_to_sheet([
        { Field: "Port Index", AllowedValues: "Optional. Physical slot on the faceplate diagram; leave blank to derive it from the port name." },
        { Field: "Port Mode", AllowedValues: "Access, Trunk, Routed, LACP" },
        { Field: "Status", AllowedValues: "Active, Inactive, Down" },
        { Field: "Speed", AllowedValues: "10/100M, 1G, 10G, 25G, 40G, 100G, Auto" },
        { Field: "Media Type", AllowedValues: "Copper (RJ45), Fiber (SFP/SFP+), Twinax (DAC)" },
        ...siteVlans.map((vlan) => ({ Field: "VLAN ID", AllowedValues: `${vlan.vlanId} - ${vlan.name}` })),
    ]);

    XLSX.utils.book_append_sheet(workbook, portsSheet, "Ports");
    XLSX.utils.book_append_sheet(workbook, referenceSheet, "Reference");
    return XLSX.write(workbook, { type: "base64", bookType: "xlsx" });
}

export type PortImportResult = {
  success: boolean;
  inserted: number;
  errors: string[];
  message?: string;
};

export async function importPortsFromFile(
  deviceId: number,
  formData: FormData,
): Promise<PortImportResult> {
  const auth = await requireActiveSiteAdminAction();
  if (!auth.ok) {
    return { success: false, inserted: 0, errors: [auth.message] };
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { success: false, inserted: 0, errors: ["Empty file"] };
  }

  const [device] = await db
    .select({ id: devices.id })
    .from(devices)
    .where(and(eq(devices.id, deviceId), eq(devices.siteId, auth.activeSiteId)))
    .limit(1);

  if (!device) {
    return { success: false, inserted: 0, errors: ["Perangkat tidak ditemukan di site aktif."] };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const fileName = file.name.toLowerCase();

  let rows: Record<string, unknown>[];
  try {
    if (fileName.endsWith(".csv") || file.type === "text/csv") {
      const text = buffer.toString("utf8");
      const workbook = XLSX.read(text, { type: "string" });
      const firstSheet = workbook.SheetNames[0];
      if (!firstSheet) {
        return { success: false, inserted: 0, errors: ["Empty file"] };
      }
      rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[firstSheet], { defval: "" });
    } else {
      const workbook = XLSX.read(buffer, { type: "buffer" });
      const worksheet = workbook.Sheets.Ports ?? workbook.Sheets[workbook.SheetNames[0]];
      if (!worksheet) {
        return { success: false, inserted: 0, errors: ["Sheet 'Ports' not found in import file."] };
      }
      rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, { defval: "" });
    }
  } catch (error) {
    return {
      success: false,
      inserted: 0,
      errors: [`Failed to parse file: ${error instanceof Error ? error.message : "unknown error"}`],
    };
  }

  if (rows.length === 0) {
    return { success: false, inserted: 0, errors: ["Empty file"] };
  }

  if (rows.length > 500) {
    return { success: false, inserted: 0, errors: ["Maksimum 500 port bisa diimport dalam satu file."] };
  }

  const [siteVlans, existingPorts] = await Promise.all([
    db
      .select({ id: vlans.id, vlanId: vlans.vlanId, name: vlans.name })
      .from(vlans)
      .where(eq(vlans.siteId, auth.activeSiteId)),
    db
      .select({ portName: networkPorts.portName })
      .from(networkPorts)
      .where(eq(networkPorts.deviceId, deviceId)),
  ]);

  const parsed = parseNetworkPortImportRows(rows, {
    deviceId,
    vlanRefs: siteVlans,
    existingPortNames: existingPorts.map((port) => port.portName),
  });

  if (parsed.errors.length > 0) {
    return { success: false, inserted: 0, errors: parsed.errors };
  }

  try {
    await db.insert(networkPorts).values(parsed.ports);
    await logAudit({
      action: "CREATE",
      entity: "network_port",
      entityName: `Import (${parsed.ports.length} ports)`,
      detail: `DeviceID: ${deviceId}`,
    });
  } catch (error) {
    return {
      success: false,
      inserted: 0,
      errors: [
        `Failed to insert ports: ${error instanceof Error ? error.message : "unknown error"}`,
      ],
    };
  }

  revalidatePath("/admin/network");
  revalidatePath(`/admin/devices/${deviceId}/network`);

  return {
    success: true,
    inserted: parsed.ports.length,
    errors: [],
    message: `${parsed.ports.length} ports imported successfully.`,
  };
}

export async function importPortsFromXlsx(deviceId: number, base64Xlsx: string) {
    const auth = await requireActiveSiteAdminAction();
    if (!auth.ok) throw new Error(auth.message);

    const [device] = await db
        .select({ id: devices.id })
        .from(devices)
        .where(and(eq(devices.id, deviceId), eq(devices.siteId, auth.activeSiteId)))
        .limit(1);

    if (!device) throw new Error("Perangkat tidak ditemukan di site aktif.");

    const workbook = XLSX.read(base64Xlsx, { type: "base64" });
    const worksheet = workbook.Sheets.Ports;
    if (!worksheet) throw new Error("Sheet 'Ports' tidak ditemukan di file import.");

    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, { defval: "" });
    if (rows.length > 500) throw new Error("Maksimum 500 port bisa diimport dalam satu file.");

    const siteVlans = await db
        .select({ id: vlans.id, vlanId: vlans.vlanId, name: vlans.name })
        .from(vlans)
        .where(eq(vlans.siteId, auth.activeSiteId));
    const existingPorts = await db
        .select({ portName: networkPorts.portName })
        .from(networkPorts)
        .where(eq(networkPorts.deviceId, deviceId));

    const parsed = parseNetworkPortImportRows(rows, {
        deviceId,
        vlanRefs: siteVlans,
        existingPortNames: existingPorts.map((port) => port.portName),
    });

    if (parsed.errors.length > 0) throw new Error(parsed.errors.slice(0, 10).join("\n"));

    await bulkAddPorts(parsed.ports);
    return { imported: parsed.ports.length };
}
export async function updatePort(id: number, data: Partial<typeof networkPorts.$inferInsert>) {
    const auth = await requireActiveSiteAdminAction();
    if (!auth.ok) throw new Error(auth.message);

    // Get current port info for bidirectional cleanup if connection changed
    const currentPort = await db
        .select({
            id: networkPorts.id,
            deviceId: networkPorts.deviceId,
            connectedToPortId: networkPorts.connectedToPortId,
            faceplatePortCount: devices.faceplatePortCount,
            faceplateUplinkCount: devices.faceplateUplinkCount,
        })
        .from(networkPorts)
        .innerJoin(devices, eq(networkPorts.deviceId, devices.id))
        .where(and(eq(networkPorts.id, id), eq(devices.siteId, auth.activeSiteId)))
        .limit(1);

    if (currentPort.length === 0) throw new Error("Port tidak ditemukan di site aktif.");

    if (data.connectedToPortId === id) throw new Error("Port tidak dapat terhubung ke dirinya sendiri.");

    assertFaceplateSlotInRange(data.portIndex, currentPort[0]);

    try {
        // Link bookkeeping runs in one transaction: a failure halfway must not
        // leave the old link released while the new one was never written.
        await db.transaction(async (tx) => {
            await tx.update(networkPorts).set(data).where(eq(networkPorts.id, id));

            // Handle Bidirectional cable disconnects/reconnects. The connection
            // only changes when the caller explicitly sends connectedToPortId
            // (null = clear, id = relink); an omitted field keeps the stored link
            // so that editing unrelated fields never destroys the remote pointer.
            const oldConn = currentPort[0].connectedToPortId;
            const newConn = data.connectedToPortId === undefined ? oldConn : data.connectedToPortId;

            if (oldConn !== newConn) {
                // Unlink the old peer first so it never keeps a stale
                // one-directional pointer to this port.
                if (oldConn) {
                    await tx.update(networkPorts).set({ connectedToDeviceId: null, connectedToPortId: null }).where(eq(networkPorts.id, oldConn));
                }
                // Replace: before taking over the new target, release any port
                // still pointing at it (the pair it formed is broken on both
                // sides), then write the back-pointer from it to this port.
                if (newConn && data.deviceId) {
                    await tx.update(networkPorts)
                        .set({ connectedToDeviceId: null, connectedToPortId: null })
                        .where(and(eq(networkPorts.connectedToPortId, newConn), ne(networkPorts.id, id)));
                    await tx.update(networkPorts).set({ connectedToDeviceId: data.deviceId, connectedToPortId: id }).where(eq(networkPorts.id, newConn));
                }
            }
        });
        await logAudit({ action: "UPDATE", entity: "network_port", entityId: id, entityName: data.portName, detail: `DeviceID: ${data.deviceId || '-'}` });
    } catch (error) {
        throw new Error("Gagal memperbarui konfigurasi port jaringan. Silakan ulangi.");
    }

    revalidatePath("/admin/network");
    const ownerDeviceId = data.deviceId ?? currentPort[0].deviceId;
    if (ownerDeviceId) revalidatePath(`/admin/devices/${ownerDeviceId}/network`);
}

export async function deletePort(id: number) {
    const auth = await requireActiveSiteAdminAction();
    if (!auth.ok) throw new Error(auth.message);

    // Fetch port and verify site access
    const port = await db
        .select({
            id: networkPorts.id,
            deviceId: networkPorts.deviceId,
            connectedToPortId: networkPorts.connectedToPortId,
        })
        .from(networkPorts)
        .innerJoin(devices, eq(networkPorts.deviceId, devices.id))
        .where(and(eq(networkPorts.id, id), eq(devices.siteId, auth.activeSiteId)))
        .limit(1);

    if (port.length === 0) {
        // Port already deleted or not found — return gracefully for sequential/concurrent operations
        return { success: true };
    }

    try {
        // 1. Clean up incoming links from any other ports referencing this port
        await db.update(networkPorts)
            .set({ connectedToDeviceId: null, connectedToPortId: null })
            .where(eq(networkPorts.connectedToPortId, id));

        // 2. Clean up outgoing link from this port to remote port
        if (port[0].connectedToPortId) {
            await db.update(networkPorts)
                .set({ connectedToDeviceId: null, connectedToPortId: null })
                .where(eq(networkPorts.id, port[0].connectedToPortId));
        }

        // 3. Delete the port
        await db.delete(networkPorts).where(eq(networkPorts.id, id));
        await logAudit({ action: "DELETE", entity: "network_port", entityId: id });
    } catch (error) {
        console.error("Failed to delete network port:", error);
        throw new Error("Gagal menghapus port jaringan secara permanen.");
    }
    revalidatePath("/admin/network");
    revalidatePath(`/admin/devices/${port[0].deviceId}/network`);
    return { success: true };
}

/**
 * Declares how many physical ports a device exposes so its faceplate diagram can
 * be drawn. A zero port count turns the faceplate off again.
 */
export async function updateDeviceFaceplate(deviceId: number, input: FaceplateConfigInput) {
    const auth = await requireActiveSiteAdminAction();
    if (!auth.ok) throw new Error(auth.message);

    const [device] = await db
        .select({ id: devices.id, name: devices.name })
        .from(devices)
        .where(and(eq(devices.id, deviceId), eq(devices.siteId, auth.activeSiteId)))
        .limit(1);

    if (!device) throw new Error("Perangkat tidak ditemukan di site aktif.");

    const config = normalizeFaceplateConfig(input);
    const isDisabled = config.portCount === 0;

    try {
        await db.update(devices)
            .set({
                faceplatePortCount: isDisabled ? null : config.portCount,
                faceplateUplinkCount: isDisabled ? 0 : config.uplinkCount,
                faceplateRows: config.rows,
                faceplateNumbering: config.numbering,
            })
            .where(and(eq(devices.id, deviceId), eq(devices.siteId, auth.activeSiteId)));

        await logAudit({
            action: "UPDATE",
            entity: "device",
            entityId: deviceId,
            entityName: device.name,
            detail: isDisabled
                ? "Faceplate layout disabled"
                : `Faceplate: ${config.portCount} ports + ${config.uplinkCount} uplink, ${config.rows} row(s), ${config.numbering}`,
        });
    } catch (error) {
        throw new Error("Gagal menyimpan layout faceplate perangkat. Silakan coba lagi.");
    }

    revalidatePath(`/admin/devices/${deviceId}/network`);
}

/** Sets or clears the physical slot override for a single port. */
export async function updatePortSlot(id: number, portIndex: number | null) {
    const auth = await requireActiveSiteAdminAction();
    if (!auth.ok) throw new Error(auth.message);

    const [port] = await db
        .select({
            id: networkPorts.id,
            deviceId: networkPorts.deviceId,
            portName: networkPorts.portName,
            faceplatePortCount: devices.faceplatePortCount,
            faceplateUplinkCount: devices.faceplateUplinkCount,
        })
        .from(networkPorts)
        .innerJoin(devices, eq(networkPorts.deviceId, devices.id))
        .where(and(eq(networkPorts.id, id), eq(devices.siteId, auth.activeSiteId)))
        .limit(1);

    if (!port) throw new Error("Port tidak ditemukan di site aktif.");

    const slot = portIndex === null || !Number.isInteger(portIndex) || portIndex < 1 ? null : portIndex;
    if (slot !== null) assertFaceplateSlotInRange(slot, port);

    try {
        await db.update(networkPorts).set({ portIndex: slot }).where(eq(networkPorts.id, id));
        await logAudit({
            action: "UPDATE",
            entity: "network_port",
            entityId: id,
            entityName: port.portName,
            detail: slot === null ? "Slot override cleared" : `Slot override: ${slot}`,
        });
    } catch (error) {
        throw new Error("Gagal menyimpan posisi slot port. Silakan coba lagi.");
    }

    revalidatePath(`/admin/devices/${port.deviceId}/network`);
}


