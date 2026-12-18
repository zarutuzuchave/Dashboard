"use strict";
// Atualiza os indicadores e a distribuição dos produtos filtrados.
const resumo = () => {
  const grupos = new Map();
  const distintas = new Set(), repetidas = new Set(), codigos = new Set();
  const tamanhos = faixas.map(() => 0);
  for (const p of resultado) {
    if (p.codigo) codigos.add(p.codigo);
    if (p.produto) distintas.add(p.produto.toUpperCase());
    if (p.repetida) repetidas.add(p.produto.toUpperCase());
    if (!p.grupo) continue;
    if (!grupos.has(p.grupo)) tamanhos[p.faixa]++;
    grupos.set(p.grupo, (grupos.get(p.grupo) || 0) + 1);
  }
  $("codigos").textContent = numero(codigos.size);
  $("distintas").textContent = numero(distintas.size);
  $("repetidas").textContent = numero(repetidas.size);
  $("grupos").textContent = numero(grupos.size);
  barras([...grupos.entries()].sort((a, b) => b[1] - a[1] || comparar(a[0], b[0])));
  rosca(tamanhos, grupos.size);
};

const barras = grupos => {
  const painel = $("barras");
  const lista = grupos.slice(0, Number($("top").value));
  painel.style.setProperty("--barras", lista.length);
  if (!lista.length) {
    painel.innerHTML = '<p class="vazio">Nenhum grupo nesta seleção.</p>';
    return;
  }

  const maior = lista[0][1];
  const escala = Math.max(1, 10 ** Math.floor(Math.log10(maior / 4)));
  const passo = Math.ceil(maior / 4 / escala) * escala;
  const maximo = passo * 4;
  const grade = Array.from({length: 5}, (_, i) =>
    `<div style="bottom:${25 * i}%"><span>${numero(passo * i)}</span></div>`
  ).join("");

  const colunas = lista.map(([grupo, n]) => {
    const parte = (100 * n / resultado.length).toLocaleString("pt-BR", {maximumFractionDigits: 1});
    return `<button class="coluna" aria-pressed="${filtros.grupo === grupo}" data-grupo="${escapar(grupo)}"
      data-dica="${escapar(grupo)} • ${numero(n)} de ${numero(resultado.length)} (${parte}%)"
      style="--valor:${100 * n / maximo}%">
      <b><span>${numero(n)}</span></b><small>${escapar(rotulo(grupo))}</small>
    </button>`;
  }).join("");
  painel.innerHTML = `<div class="grade">${grade}</div><div class="colunas">${colunas}</div>`;
};

