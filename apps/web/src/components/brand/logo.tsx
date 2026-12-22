import React from "react";

type LogoProps = {
  variant?: "dark" | "light";
  className?: string;
  markOnly?: boolean;
};

/**
 * Logótipo real TECAGRO (fornecido pelo utilizador).
 * Usa o ficheiro de imagem original em /public/images/tecagro-logo-source.png.
 */
export function TecagroLogo({ variant = "dark", className, markOnly = false }: LogoProps) {
  return (
    <img
      src="/images/tecagro-logo-source.png"
      alt="TECAGRO"
      className={className}
      style={{
        objectFit: "contain",
        filter: variant === "light" ? "drop-shadow(0 1px 10px rgba(0,0,0,0.25))" : "none",
      }}
      draggable={false}
    />
  );
}

export function TecagroMark({ className }: { className?: string }) {
  return <TecagroLogo markOnly className={className} />;
}
