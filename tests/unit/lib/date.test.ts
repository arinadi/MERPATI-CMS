import { describe, it, expect, beforeAll, afterAll } from "vitest";
import {
    formatDate,
    formatDateLong,
    formatDateFull,
    formatDateTime,
    formatDateNumeric,
} from "@/lib/utils/date";

// 3 August 2026 was a Monday
// The offset pins the instant: dates are shown in WIB.
const SAMPLE = new Date("2026-08-03T14:05:00+07:00");

describe("date formatting", () => {
    it("renders short dates in Indonesian by default", () => {
        expect(formatDate(SAMPLE)).toBe("3 Agu 2026");
    });

    it("renders short dates in English when asked", () => {
        expect(formatDate(SAMPLE, "en")).toBe("Aug 3, 2026");
    });

    it("spells out the month for long dates", () => {
        expect(formatDateLong(SAMPLE)).toBe("3 Agustus 2026");
        expect(formatDateLong(SAMPLE, "en")).toBe("August 3, 2026");
    });

    it("includes the weekday for full dates", () => {
        expect(formatDateFull(SAMPLE)).toBe("Senin, 3 Agustus 2026");
        expect(formatDateFull(SAMPLE, "en")).toBe("Monday, August 3, 2026");
    });

    it("includes the clock time only for formatDateTime", () => {
        expect(formatDateTime(SAMPLE, "en")).toBe("Aug 3, 2026, 14:05");
        expect(formatDate(SAMPLE, "en")).not.toContain("14");
    });

    it("uses a 24-hour clock", () => {
        expect(formatDateTime(new Date("2026-08-03T00:30:00+07:00"), "en")).toContain("00:30");
        expect(formatDateTime(new Date("2026-08-03T23:45:00+07:00"), "en")).toContain("23:45");
    });

    it("renders numeric dates locale-independently and zero-padded", () => {
        expect(formatDateNumeric(SAMPLE)).toBe("2026-08-03");
        expect(formatDateNumeric(new Date("2026-11-25T12:00:00+07:00"))).toBe("2026-11-25");
    });

    it("accepts strings and timestamps", () => {
        expect(formatDate("2026-08-03T00:00:00+07:00", "en")).toBe("Aug 3, 2026");
        expect(formatDate(SAMPLE.getTime(), "en")).toBe("Aug 3, 2026");
    });

    it("returns an empty string for unparseable input instead of throwing", () => {
        expect(formatDate("not a date")).toBe("");
        expect(formatDateTime(new Date("nope"))).toBe("");
        expect(formatDateNumeric("")).toBe("");
    });
});

describe("site time zone", () => {
    const zone = process.env.TZ;
    beforeAll(() => { process.env.TZ = "UTC"; });
    afterAll(() => { process.env.TZ = zone; });

    // 03:00 WIB on 22 December is still 21 December in UTC
    const EARLY = new Date("2026-12-21T20:00:00Z");

    it("test_R6 shows the WIB day and time on a UTC server", () => {
        expect(formatDate(EARLY)).toBe("22 Des 2026");
        expect(formatDateLong(EARLY, "en")).toBe("December 22, 2026");
        expect(formatDateTime(EARLY, "en")).toBe("Dec 22, 2026, 03:00");
        expect(formatDateNumeric(EARLY)).toBe("2026-12-22");
    });
});
