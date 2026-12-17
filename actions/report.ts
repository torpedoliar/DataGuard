
"use server";

import { db } from "../db";
import { checklistEntries, checklistItems, checklistRevisions, devices, incidents, locations, racks, type ChecklistRevisionChange } from "../db/schema";
import { eq, and, desc, sql, gte, lte, or, isNull } from "drizzle-orm";
import { requireActiveSiteAction } from "../lib/action-auth";
import { logAudit } from "../lib/audit";
import type { IncidentStatus } from "@/lib/incidents";
import * as XLSX from "xlsx";




export async function getAnalyticsStats() {
    const auth = await requireActiveSiteAction();
    if (!auth.ok) return null;

    const siteId = auth.activeSiteId;

    // 1. KPIs
    const totalItems = await db
        .select({ count: sql<number>`count(*)` })
        .from(checklistItems)
        .innerJoin(checklistEntries, eq(checklistItems.entryId, checklistEntries.id))
        .where(eq(checklistEntries.siteId, siteId))
        .then(res => Number(res[0].count));

    const okItems = await db
        .select({ count: sql<number>`count(*)` })
        .from(checklistItems)
        .innerJoin(checklistEntries, eq(checklistItems.entryId, checklistEntries.id))
        .where(
            and(
                eq(checklistItems.status, 'OK'),
                eq(checklistEntries.siteId, siteId)
            )
        )
        .then(res => Number(res[0].count));

    const openIssues = await db
        .select({ count: sql<number>`count(*)` })
        .from(checklistItems)
        .innerJoin(checklistEntries, eq(checklistItems.entryId, checklistEntries.id))
        .where(
            and(
                sql`${checklistItems.status} != 'OK'`,
                eq(checklistEntries.siteId, siteId)
            )
        )
        .then(res => Number(res[0].count));
    const complianceRate = totalItems > 0 ? ((okItems / totalItems) * 100).toFixed(1) : "0";

    // 2. Monthly Trends (Last 12 months) - PostgreSQL compatible (assuming text date YYYY-MM-DD)
    const monthlyTrends = await db.select({
        month: sql<string>`SUBSTR(${checklistEntries.checkDate}, 1, 7)`,
        healthy: sql<number>`sum(case when ${checklistItems.status} = 'OK' then 1 else 0 end)`,
        faulty: sql<number>`sum(case when ${checklistItems.status} != 'OK' then 1 else 0 end)`
    })
        .from(checklistItems)
        .innerJoin(checklistEntries, eq(checklistItems.entryId, checklistEntries.id))
        .where(eq(checklistEntries.siteId, siteId))
        .groupBy(sql`SUBSTR(${checklistEntries.checkDate}, 1, 7)`)
        .orderBy(desc(sql`SUBSTR(${checklistEntries.checkDate}, 1, 7)`))
        .limit(12);

    // Reverse to show Jan -> Dec
    monthlyTrends.reverse();

    // 3. Failure by Category
    const failureByCategory = await db.select({
        category: sql<string>`${devices.categoryId}`,
        categoryName: sql<string>`(select name from categories where id = ${devices.categoryId})`,
        count: sql<number>`count(*)`
    })
        .from(checklistItems)
        .innerJoin(devices, eq(checklistItems.deviceId, devices.id))
        .innerJoin(checklistEntries, eq(checklistItems.entryId, checklistEntries.id))
        .where(
            and(
                sql`${checklistItems.status} != 'OK'`,
                eq(checklistEntries.siteId, siteId)
            )
        )
        .groupBy(devices.categoryId)
        .orderBy(desc(sql`count(*)`))
        .limit(5);

    return {
        kpis: {
            complianceRate,
            totalAudits: totalItems,
            openIssues,
            avgResolution: "4.2 hrs" // Mocked as we don't track resolution time yet
        },
        monthlyTrends,
        failureByCategory
    };
}

export async function getReportData(
    startDate: string,
    endDate: string,
    page: number = 1,
    pageSize: number = 20,
    incidentStatus?: IncidentStatus
) {
    const auth = await requireActiveSiteAction();
    if (!auth.ok) return { data: [], total: 0, totalPages: 0, currentPage: page };

    const siteId = auth.activeSiteId;

    // Build where clause. Same population as the dashboard/grid: auditable
    // rack (or no rack) AND not excluded from the checklist — so report
    // listings, totals, and pagination all agree with every other surface.
    // (Aggregates like getAnalyticsStats count checklist ITEMS and are not a
    // population, so they correctly stay unfiltered here.)
    const whereClause = and(
        gte(checklistEntries.checkDate, startDate),
        lte(checklistEntries.checkDate, endDate),
        eq(checklistEntries.siteId, siteId),
        eq(devices.excludeChecklist, false),
        incidentStatus ? eq(incidents.status, incidentStatus) : undefined,
        or(eq(racks.isAuditable, true), isNull(racks.id)),
    );

    // Get total count
    const countResult = await db
        .select({ count: sql<number>`count(*)` })
        .from(checklistItems)
        .innerJoin(checklistEntries, eq(checklistItems.entryId, checklistEntries.id))
        .innerJoin(devices, eq(checklistItems.deviceId, devices.id))
        .leftJoin(racks, and(eq(racks.siteId, devices.siteId), sql`lower(${racks.name}) = lower(${devices.rackName})`))
        .leftJoin(incidents, eq(incidents.checklistItemId, checklistItems.id))
        .where(whereClause)
        .then(res => res[0]?.count || 0);

    const total = Number(countResult);
    const totalPages = Math.ceil(total / pageSize);
    const currentPage = Math.min(page, totalPages) || 1;

    // Get paginated data
    const results = await db
        .select({
            id: checklistItems.id,
            date: checklistEntries.checkDate,
            time: checklistEntries.checkTime,
            shift: checklistEntries.shift,
            device: devices.name,
            location: locations.name,
            status: checklistItems.status,
            remarks: checklistItems.remarks,
            photo: checklistItems.photoPath,
            checker: sql<string>`(select username from users where id = ${checklistEntries.userId})`,
            category: sql<string>`(select name from categories where id = ${devices.categoryId})`,
            entryId: checklistEntries.id,
            incidentId: incidents.id,
            incidentStatus: incidents.status,
            incidentSeverity: incidents.severity,
        })
        .from(checklistItems)
        .innerJoin(checklistEntries, eq(checklistItems.entryId, checklistEntries.id))
        .innerJoin(devices, eq(checklistItems.deviceId, devices.id))
        .leftJoin(locations, eq(devices.locationId, locations.id))
        .leftJoin(racks, and(eq(racks.siteId, devices.siteId), sql`lower(${racks.name}) = lower(${devices.rackName})`))
        .leftJoin(incidents, eq(incidents.checklistItemId, checklistItems.id))
        .where(whereClause)
        .orderBy(desc(checklistEntries.checkDate), desc(checklistEntries.checkTime))
        .limit(pageSize)
        .offset((currentPage - 1) * pageSize);

    return { data: results, total, totalPages, currentPage };
}

export async function getRawExportData(startDate: string, endDate: string, incidentStatus?: IncidentStatus) {
    const auth = await requireActiveSiteAction();
    if (!auth.ok) return null;

    const siteId = auth.activeSiteId;

    return await db
        .select({
            id: checklistItems.id,
            date: checklistEntries.checkDate,
            time: checklistEntries.checkTime,
            shift: checklistEntries.shift,
            device: devices.name,
            location: locations.name,
            status: checklistItems.status,
            remarks: checklistItems.remarks,
            photo: checklistItems.photoPath,
            checker: sql<string>`(select username from users where id = ${checklistEntries.userId})`,
            category: sql<string>`(select name from categories where id = ${devices.categoryId})`,
            incidentId: incidents.id,
            incidentStatus: incidents.status,
            incidentSeverity: incidents.severity,
        })
        .from(checklistItems)
        .innerJoin(checklistEntries, eq(checklistItems.entryId, checklistEntries.id))
        .innerJoin(devices, eq(checklistItems.deviceId, devices.id))
        .leftJoin(locations, eq(devices.locationId, locations.id))
        .leftJoin(racks, and(eq(racks.siteId, devices.siteId), sql`lower(${racks.name}) = lower(${devices.rackName})`))
        .leftJoin(incidents, eq(incidents.checklistItemId, checklistItems.id))
        .where(
            and(
                gte(checklistEntries.checkDate, startDate),
                lte(checklistEntries.checkDate, endDate),
                eq(checklistEntries.siteId, siteId),
                eq(devices.excludeChecklist, false),
                incidentStatus ? eq(incidents.status, incidentStatus) : undefined,
                or(eq(racks.isAuditable, true), isNull(racks.id)),
            )
        )
        .orderBy(desc(checklistEntries.checkDate), desc(checklistEntries.checkTime));
}

export async function getRawRoomTempExportData(startDate: string, endDate: string) {
    const auth = await requireActiveSiteAction();
    if (!auth.ok) return [];

    const siteLocations = await db
        .select({ id: locations.id, name: locations.name })
        .from(locations)
        .where(eq(locations.siteId, auth.activeSiteId));
    const locNameMap = new Map(siteLocations.map((l) => [String(l.id), l.name]));

    const entriesWithTemps = await db
        .select({
            checkDate: checklistEntries.checkDate,
            checkTime: checklistEntries.checkTime,
            shift: checklistEntries.shift,
            locationTemps: checklistEntries.locationTemps,
            checker: sql<string>`(select username from users where id = ${checklistEntries.userId})`,
        })
        .from(checklistEntries)
        .where(
            and(
                gte(checklistEntries.checkDate, startDate),
                lte(checklistEntries.checkDate, endDate),
                eq(checklistEntries.siteId, auth.activeSiteId),
            )
        )
        .orderBy(desc(checklistEntries.checkDate), desc(checklistEntries.checkTime));

    const tempRows: { date: string; time: string; shift: string; location: string; tempC: number; thresholdC: number; isOver: boolean; checker: string }[] = [];
    for (const entry of entriesWithTemps) {
        for (const [locId, temp] of Object.entries(entry.locationTemps ?? {})) {
            const locName = (temp as { locationName?: string }).locationName || locNameMap.get(String(locId)) || `Ruangan ${locId}`;
            const isOver = temp.tempC > temp.thresholdC;
            tempRows.push({
                date: entry.checkDate,
                time: entry.checkTime,
                shift: entry.shift,
                location: locName,
                tempC: temp.tempC,
                thresholdC: temp.thresholdC,
                isOver,
                checker: entry.checker || "-",
            });
        }
    }
    return tempRows;
}

export async function getChecklistRevisionsForRange(startDate: string, endDate: string) {
    const auth = await requireActiveSiteAction();
    if (!auth.ok) return [];

    try {
        const rows = await db
            .select()
            .from(checklistRevisions)
            .where(and(
                eq(checklistRevisions.siteId, auth.activeSiteId),
                gte(checklistRevisions.checkDate, startDate),
                lte(checklistRevisions.checkDate, endDate),
            ))
            .orderBy(desc(checklistRevisions.createdAt))
            .limit(200);

        return rows.map((row) => ({
            id: row.id,
            entryId: row.entryId,
            checkDate: row.checkDate,
            actionType: row.actionType,
            editedByUsername: row.editedByUsername,
            isBackdated: row.isBackdated,
            passwordVerified: row.passwordVerified,
            reason: row.reason,
            changes: (Array.isArray(row.changesJson) ? row.changesJson : []) as ChecklistRevisionChange[],
            createdAt: row.createdAt.toISOString(),
        }));
    } catch {
        // Before migration 0089 is applied on an existing DB, fail gracefully.
        return [];
    }
}

export async function exportToExcel(startDate: string, endDate: string, incidentStatus?: IncidentStatus) {
    // Get all data (no pagination for export)
    const data = await getRawExportData(startDate, endDate, incidentStatus);
    if (!data) return null;

    // Transform for Excel
    const excelData = data.map(item => ({
        Date: item.date,
        Time: item.time,
        Shift: item.shift,
        Device: item.device,
        Location: item.location,
        Category: item.category,
        Status: item.status,
        Incident: item.incidentId ? `#${item.incidentId}` : "-",
        IncidentStatus: item.incidentStatus ?? "-",
        IncidentSeverity: item.incidentSeverity ?? "-",
        Remarks: item.remarks || "-",
        Checker: item.checker,
        Photo: item.photo ? "Yes" : "No"
    }));

    const worksheet = XLSX.utils.json_to_sheet(excelData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Report");

    // Include Room Temperature sheet if readings exist
    const roomTemps = await getRawRoomTempExportData(startDate, endDate);
    if (roomTemps && roomTemps.length > 0) {
        const tempExcelData = roomTemps.map((item) => ({
            Date: item.date,
            Time: item.time,
            Shift: item.shift,
            "Ruangan / Location": item.location,
            "Suhu (°C)": item.tempC,
            "Batas Normal (°C)": item.thresholdC,
            Status: item.isOver ? "OVER THRESHOLD" : "NORMAL",
            Checker: item.checker,
        }));
        const tempSheet = XLSX.utils.json_to_sheet(tempExcelData);
        XLSX.utils.book_append_sheet(workbook, tempSheet, "Suhu Ruangan");
    }

    // Include Audit Backdate & Change History sheet if revisions exist
    const revisions = await getChecklistRevisionsForRange(startDate, endDate);
    if (revisions.length > 0) {
        const revExcelData = revisions.map((rev) => ({
            Timestamp: new Date(rev.createdAt).toLocaleString("en-GB"),
            "Audit Date": rev.checkDate,
            Operator: rev.editedByUsername,
            Type: rev.actionType === "backdate_create" ? "Backdate Create" : rev.actionType === "backdate_update" ? "Backdate Edit" : "Edit",
            Backdated: rev.isBackdated ? "Yes" : "No",
            "Password Verified": rev.passwordVerified ? "Yes" : "No",
            Reason: rev.reason || "-",
            "Changes Count": rev.changes.length,
            "Changes Summary": rev.changes.slice(0, 10).map((c) => `${c.deviceName}: ${c.previousStatus ?? "NEW"} -> ${c.newStatus}`).join("; ") || "-",
        }));
        const revSheet = XLSX.utils.json_to_sheet(revExcelData);
        XLSX.utils.book_append_sheet(workbook, revSheet, "Audit History");
    }

    // Generate buffer
    const buffer = XLSX.write(workbook, { type: "base64", bookType: "xlsx" });

    await logAudit({
        action: "EXPORT",
        entity: "checklist",
        entityName: `Excel ${startDate}..${endDate}`,
        detail: `start=${startDate}, end=${endDate}, status=${incidentStatus ?? "all"}, rows=${excelData.length}`,
    });

    return buffer;
}
