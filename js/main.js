"use strict";

// Restaura preferências e carrega os dados ao abrir a página.
try {
  favoritos = new Set(JSON.parse(localStorage.getItem("mnm-favoritos") || "[]"));
  tema(localStorage.getItem("mnm-tema") === "escuro");
} catch { tema(false); }
navegar();
carregar();
