import { describe, expect, it } from "vitest";
import { contactSchema } from "./schema";

const base = { name: "Juan", phone: "993 111 2233", message: "Busco una bomba" };

describe("contactSchema", () => {
  it("no exige correo", () => expect(contactSchema.safeParse(base).success).toBe(true));
  it("exige WhatsApp o teléfono", () => {
    expect(contactSchema.safeParse({ ...base, phone: "" }).success).toBe(false);
    expect(contactSchema.safeParse({ ...base, phone: undefined }).success).toBe(false);
  });
  it("guarda el teléfono solo con dígitos", () => expect(contactSchema.parse(base).phone).toBe("9931112233"));
  it("acepta correo vacío y lo deja como undefined", () => expect(contactSchema.parse({ ...base, email: "" }).email).toBeUndefined());
  it("rechaza correo mal escrito si lo dan", () => expect(contactSchema.safeParse({ ...base, email: "x@" }).success).toBe(false));
});
