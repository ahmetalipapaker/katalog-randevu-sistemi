import { describe, expect, it } from "vitest";
import { buildStatusMessage, buildWhatsAppLink, formatDayMonth, toWhatsAppNumber } from "./whatsapp";

describe("toWhatsAppNumber", () => {
  it("normalizes the usual Turkish formats", () => {
    expect(toWhatsAppNumber("0532 123 45 67")).toBe("905321234567");
    expect(toWhatsAppNumber("532-123-4567")).toBe("905321234567");
    expect(toWhatsAppNumber("+90 (532) 123 45 67")).toBe("905321234567");
    expect(toWhatsAppNumber("0090 532 123 45 67")).toBe("905321234567");
    expect(toWhatsAppNumber("905321234567")).toBe("905321234567");
  });

  it("keeps foreign numbers written with a plus", () => {
    expect(toWhatsAppNumber("+49 151 2345 6789")).toBe("4915123456789");
  });

  it("rejects junk", () => {
    expect(toWhatsAppNumber("")).toBeNull();
    expect(toWhatsAppNumber(null)).toBeNull();
    expect(toWhatsAppNumber("12345")).toBeNull();
  });
});

describe("messages", () => {
  it("formats the date in Turkish", () => {
    expect(formatDayMonth("2026-12-12")).toBe("12 Aralık");
  });

  it("builds a confirmation with the status link", () => {
    const msg = buildStatusMessage({
      status: "confirmed",
      customerName: "Ayşe Kaya",
      businessName: "Kahve Durağı",
      date: "2026-12-12",
      time: "17:30:00",
      isAppointment: false,
      statusUrl: "https://x.test/randevu/abc",
    });
    expect(msg).toContain("Merhaba Ayşe");
    expect(msg).toContain("12 Aralık 17:30 rezervasyonun onaylandı");
    expect(msg).toContain("https://x.test/randevu/abc");
  });

  it("builds a cancellation", () => {
    const msg = buildStatusMessage({
      status: "cancelled",
      customerName: "Mehmet",
      businessName: "Berber",
      date: "2026-01-03",
      time: "10:00",
      isAppointment: true,
      statusUrl: "u",
    });
    expect(msg).toContain("3 Ocak 10:00 randevun iptal edildi");
  });

  it("encodes the text in the link", () => {
    expect(buildWhatsAppLink("905321234567", "a b&c")).toBe("https://wa.me/905321234567?text=a%20b%26c");
  });
});
