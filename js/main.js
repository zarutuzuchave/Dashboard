"use strict";

// Restaura preferências e carrega os dados ao abrir a página.
try {
  favoritos = new Set(JSON.parse(localStorage.getItem("mnm-favoritos") || "[]"));
} catch { favoritos = new Set(); }
navegar();
carregar();
