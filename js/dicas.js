"use strict";
// Posiciona as dicas perto do item que as originou.
const mostrarDica = alvo => {
  const dica = $("dica");
  dica.textContent = alvo.dataset.dica;
  dica.hidden = false;
  const pos = alvo.getBoundingClientRect();
  dica.style.left = Math.max(8, Math.min(innerWidth - dica.offsetWidth - 8, pos.left + (pos.width - dica.offsetWidth) / 2)) + "px";
  dica.style.top = (pos.top > dica.offsetHeight + 12 ? pos.top - dica.offsetHeight - 8 : pos.bottom + 8) + "px";
};

document.addEventListener("mouseover", evento => {
  const alvo = evento.target.closest("[data-dica]");
  if (alvo) mostrarDica(alvo);
  else $("dica").hidden = true;
});
document.addEventListener("focusin", evento => {
  if (evento.target.dataset.dica) mostrarDica(evento.target);
  else $("dica").hidden = true;
});
window.addEventListener("scroll", () => $("dica").hidden = true, true);
document.addEventListener("keydown", evento => {
  if (evento.key === "Escape") $("dica").hidden = true;
  if (evento.key === "/" && !evento.target.matches("input,select") && !document.querySelector("dialog[open]")) {
    evento.preventDefault();
    $("busca").focus();
  }
});
document.querySelectorAll(".sair").forEach(b => b.onclick = () => b.closest("dialog").close());
window.addEventListener("hashchange", navegar);
