"use strict";
// Sincroniza a aba exibida com o endereço da página.
const navegar = () => {
  const destino = location.hash.slice(1);
  aba = Object.hasOwn(titulos, destino) ? destino : "geral";
  $("titulo").textContent = titulos[aba];
  $("resumo").hidden = aba !== "geral";
  for (const link of document.querySelectorAll("nav a")) {
    if (link.hash === "#" + aba) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  if (atualizado) aplicar();
  window.scrollTo(0, 0);
};
