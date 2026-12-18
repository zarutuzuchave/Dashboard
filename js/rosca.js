"use strict";
// Desenha a distribuição dos grupos por tamanho.
const rosca = (tamanhos, total) => {
  $("totalGrupos").textContent = numero(total);
  $("legendaGrupos").textContent = total === 1 ? "grupo" : "grupos";
  let inicio = 0;
  const varias = tamanhos.filter(Boolean).length > 1;
  let desenho = total ? "" : '<circle cx="60" cy="60" r="49" stroke="var(--etiqueta)"/>';
  $("legenda").innerHTML = tamanhos.map((n, i) => {
    const cor = `var(--serie${i + 1})`;
    const selecionada = filtros.faixa === String(i);
    const pct = total ? 100 * n / total : 0;
    const espaco = varias ? Math.min(.55, pct / 5) : 0;
    const valor = total ? pct.toFixed(1).replace(".", ",") + "%" : "—";
    if (n) {
      desenho += `<circle data-faixa="${i}" class="segmento${selecionada ? " selecionado" : ""}" cx="60" cy="60" r="49" pathLength="100"
        stroke="${cor}" stroke-dasharray="${pct - espaco} 100" stroke-dashoffset="${-inicio - espaco / 2}"/>`;
      inicio += pct;
    }
    return `<button data-faixa="${i}" aria-pressed="${selecionada}" ${n ? "" : "disabled"}>
      <i style="background:${cor}"></i><span>${faixas[i]}</span><b>${numero(n)}</b><small>${valor}</small>
    </button>`;
  }).join("");
  $("rosca").innerHTML = desenho;
  $("legenda").querySelectorAll("button").forEach(botao => {
    const arco = $("rosca").querySelector(`[data-faixa="${botao.dataset.faixa}"]`);
    if (!arco) return;
    botao.onmouseenter = () => arco.classList.add("destaque");
    botao.onmouseleave = () => arco.classList.remove("destaque");
  });
};

$("resumo").addEventListener("click", evento => {
  const alvo = evento.target.closest("[data-grupo], [data-faixa]");
  if (!alvo) return;
  $("dica").hidden = true;
  if (alvo.dataset.grupo) alternarFiltro("grupo", alvo.dataset.grupo);
  else alternarFiltro("faixa", alvo.dataset.faixa);
});
