/** Culturas suportadas pelo motor agronómico (chaves alinhadas com o backend). */
export type CropOption = { key: string; label: string; perennial?: boolean };

export const CROP_OPTIONS: CropOption[] = [
  { key: "milho", label: "Milho" },
  { key: "feijao", label: "Feijão" },
  { key: "cafe", label: "Café", perennial: true },
  { key: "mandioca", label: "Mandioca" },
  { key: "tomate", label: "Tomate" },
  { key: "banana", label: "Banana", perennial: true },
  { key: "batata", label: "Batata" },
  { key: "arroz", label: "Arroz" },
  { key: "soja", label: "Soja" },
  { key: "hortalicas", label: "Hortícolas" },
  { key: "pastagem", label: "Pastagem", perennial: true },
  { key: "girassol", label: "Girassol" },
  { key: "amendoim", label: "Amendoim" },
  { key: "sorgo", label: "Sorgo" },
  { key: "trigo", label: "Trigo" },
  { key: "cebola", label: "Cebola" },
  { key: "citrinos", label: "Citrinos", perennial: true },
  { key: "ananas", label: "Ananás", perennial: true },
  { key: "algodao", label: "Algodão" },
  { key: "geral", label: "Cultura genérica" },
];

export function cropLabel(key?: string | null): string {
  if (!key) return "Cultura";
  return CROP_OPTIONS.find((c) => c.key === key)?.label || key;
}

export function matchCropKey(name?: string | null): string | null {
  if (!name) return null;
  const norm = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
  for (const c of CROP_OPTIONS) {
    const label = c.label.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (norm === c.key || norm === label || norm.includes(label) || label.includes(norm)) return c.key;
  }
  return null;
}
