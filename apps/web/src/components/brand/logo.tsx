import React from "react";

type LogoProps = {
  variant?: "dark" | "light";
  className?: string;
  markOnly?: boolean;
};

/**
 * Logótipo real TECAGRO (fornecido pelo utilizador), com as margens
 * transparentes removidas para ficar maior e mais legível em qualquer fundo.
 * Ficheiro original: /images/tecagro-logo-source.png
 * Versão recortada: /images/tecagro-logo-trim.png
 */
export function TecagroLogo({ variant = "dark", className }: LogoProps) {
  return (
    <img
      src="/images/tecagro-logo-trim.png"
      alt="TECAGRO"
      className={className}
      style={{
        objectFit: "contain",
        filter: variant === "light" ? "brightness(1.25) saturate(1.15) drop-shadow(0 2px 10px rgba(0,0,0,0.5))" : "none",
      }}
      draggable={false}
    />
  );
}

export function TecagroMark({ className }: { className?: string }) {
  return (
    <img
      src="/images/tecagro-logo-trim.png"
      alt="TECAGRO"
      className={className}
      style={{ objectFit: "contain" }}
      draggable={false}
    />
  );
}
