"use strict";

// Atualiza os indicadores e a distribuição dos produtos filtrados.
const resumo = () => {
  const grupos = new Map();
  const distintas = new Set(), repetidas = new Set(), codigos = new Set();
  const tamanhos = faixas.map(() => 0);

  for (const p of resultado) {
    if (p.codigo) codigos.add(p.codigo);
    if (p.produto) {
      const nome = p.produto.toUpperCase();
      distintas.add(nome);
      if (p.repetida) repetidas.add(nome);
    }
    if (!p.grupo) continue;
    if (!grupos.has(p.grupo)) tamanhos[p.faixa]++;
    grupos.set(p.grupo, (grupos.get(p.grupo) || 0) + 1);
  }

  $("codigos").textContent = numero(codigos.size);
  $("distintas").textContent = numero(distintas.size);
  $("repetidas").textContent = numero(repetidas.size);
  $("grupos").textContent = numero(grupos.size);

  const ranking = [...grupos.entries()].sort((a, b) => b[1] - a[1] || comparar(a[0], b[0]));
  barras(ranking);
  rosca(tamanhos, grupos.size);
};

const barras = grupos => {
  const painel = $("barras");
  const lista = grupos.slice(0, 10);
  painel.style.setProperty("--barras", lista.length);

  if (!lista.length) {
    painel.innerHTML = '<p class="vazio">Nenhum grupo nesta seleção.</p>';
    return;
  }

  const total = resultado.length || 1;
  const selecionados = new Set(filtros.grupo || []);
  const maior = Math.max(1, lista[0][1]);
  const escala = 10 ** Math.floor(Math.log10(Math.max(1, maior / 4)));
  const passo = Math.ceil(maior / 4 / escala) * escala;
  const maximo = passo * 4;

  const grade = Array.from({ length: 5 }, (_, i) =>
    `<div style="bottom:${25 * i}%"><span>${numero(passo * i)}</span></div>`
  ).join("");

  const colunas = lista.map(([grupo, n]) => {
    const parte = (100 * n / total).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
    return `<button class="coluna" aria-pressed="${selecionados.has(grupo)}" data-grupo="${escapar(grupo)}"
      data-dica="${escapar(grupo)} • ${numero(n)} de ${numero(total)} (${parte}%)"
      style="--valor:${100 * n / maximo}%">
      <b><span>${numero(n)}</span></b><small>${escapar(rotulo(grupo))}</small>
    </button>`;
  }).join("");

  painel.innerHTML = `<div class="grade">${grade}</div><div class="colunas">${colunas}</div>`;
};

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
};

// Destaque sincronizado da legenda com o arco (registrado uma única vez)
const alternarDestaqueRosca = (evento, ativo) => {
  const botao = evento.target.closest("button[data-faixa]");
  if (!botao) return;
  const arco = $("rosca").querySelector(`[data-faixa="${botao.dataset.faixa}"]`);
  if (arco) arco.classList.toggle("destaque", ativo);
};
$("legenda").addEventListener("pointerenter", e => alternarDestaqueRosca(e, true), true);
$("legenda").addEventListener("pointerleave", e => alternarDestaqueRosca(e, false), true);

$("resumo").addEventListener("click", evento => {
  const alvo = evento.target.closest("[data-grupo], [data-faixa]");
  if (!alvo) return;
  $("dica").hidden = true;
  if (alvo.dataset.grupo) alternarFiltro("grupo", alvo.dataset.grupo);
  else alternarFiltro("faixa", alvo.dataset.faixa);
});