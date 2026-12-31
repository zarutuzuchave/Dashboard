"use strict";

// Helper para ir para uma página específica e rolar para o topo da tabela
const irParaPagina = n => {
  pagina = n;
  tabela(true);
  $("nomeTabela").scrollIntoView({ block: "start" });
};

// Ordena a tabela; a exportação inclui todos os resultados filtrados.
const cabecalhos = document.querySelectorAll("[data-coluna]");
const ordenar = () => {
  resultado.sort((a, b) => sentido * (ordem === "linha" ? (a.linha || 0) - (b.linha || 0) : comparar(a[ordem], b[ordem])));
  for (const botao of cabecalhos) {
    const ativo = botao.dataset.coluna === ordem;
    botao.querySelector("svg")?.remove();
    botao.insertAdjacentHTML("beforeend", icone(ativo ? "baixo" : "ordenar"));
    if (ativo) botao.parentElement.setAttribute("aria-sort", sentido === 1 ? "ascending" : "descending");
    else botao.parentElement.removeAttribute("aria-sort");
  }
  tabela(true);
};

for (const botao of cabecalhos) {
  botao.onclick = () => {
    const campo = botao.dataset.coluna;
    sentido = campo === ordem ? -sentido : campo === "linha" ? -1 : 1;
    ordem = campo;
    pagina = 1;
    ordenar();
  };
}

// Renderiza os produtos da página atual.
const mostrarOrigem = p => baseAtiva === "*" ? `<small class="origem-produto">${escapar(p.origem)}</small>` : "";
const referencia = p => (p.codigo || "linha " + p.linha) + (baseAtiva === "*" ? " (" + p.origem + ")" : "");

const tabela = (reiniciar = false) => {
  const limite = 10;
  const total = resultado.length;
  $("contagem").textContent = numero(total);

  const paginas = Math.max(1, Math.ceil(total / limite));
  pagina = Math.max(1, Math.min(paginas, Number(pagina) || 1));
  $("destino").max = paginas;
  $("destino").value = pagina;
  $("pdf").disabled = !total;

  if (reiniciar) document.querySelector(".tabela .rolagem").scrollTop = 0;

  const inicio = (pagina - 1) * limite;
  const fim = Math.min(inicio + limite, total);

  $("linhas").innerHTML = resultado.slice(inicio, fim).map((p, i) => {
    const favorito = favoritos.has(p.chave);
    const acao = favorito ? "Remover dos favoritos" : "Adicionar aos favoritos";
    return `<tr data-indice="${inicio + i}">
      <td>${p.codigo ? `<button class="codigo" title="Copiar código">${escapar(p.codigo)} ${icone("copiar")}</button>` : "—"}</td>
      <td><button class="produto" title="Ver detalhes">${escapar(p.produto || "Sem descrição")}</button>${selos(p)}${mostrarOrigem(p)}</td>
      <td>${p.grupo ? `<button class="etiqueta" title="Filtrar por grupo">${escapar(rotulo(p.grupo))}</button>` : "—"}</td>
      <td>${escapar(p.deposito || "—")}</td>
      <td>${p.linha}</td>
      <td><button class="icone favorito" aria-label="${acao}" title="${acao}" aria-pressed="${favorito}">${icone("estrela")}</button></td>
    </tr>`;
  }).join("");

  $("vazio").hidden = total > 0;
  $("vazio").textContent = aba === "favoritos" && $("nFavoritos").hidden
    ? "Use a estrela no catálogo para guardar seus produtos favoritos neste navegador."
    : "Nenhum produto encontrado. Altere a busca ou limpe os filtros.";
  $("intervalo").textContent = total ? `${numero(inicio + 1)}–${numero(fim)} de ${numero(total)}` : "0 resultados";

  const primeira = Math.max(1, Math.min(pagina - 2, paginas - 4));
  let links = `<button aria-label="Página anterior" data-pagina="${pagina - 1}" ${pagina === 1 ? "disabled" : ""}><span class="voltar">${icone("seta")}</span></button>`;
  for (let n = primeira; n <= Math.min(paginas, primeira + 4); n++) {
    links += `<button data-pagina="${n}" ${n === pagina ? 'aria-current="page"' : ""}>${n}</button>`;
  }
  $("paginas").innerHTML = links + `<button aria-label="Próxima página" data-pagina="${pagina + 1}" ${pagina === paginas ? "disabled" : ""}>${icone("seta")}</button>`;
};

$("paginas").onclick = evento => {
  const botao = evento.target.closest("button");
  if (!botao || botao.disabled) return;
  irParaPagina(Number(botao.dataset.pagina));
};

$("ir").onsubmit = e => {
  e.preventDefault();
  irParaPagina(Number($("destino").value));
};

const salvar = (chave, valor) => {
  try { localStorage.setItem("mnm-" + chave, valor); }
  catch { avisar("O navegador não permitiu salvar suas preferências."); }
};

const detalhes = (titulo, texto, pares, nota) => {
  $("nomeDetalhe").textContent = titulo;
  const informacoes = pares.map(([nome, valor]) => `<dt>${nome}</dt><dd>${escapar(valor || "—")}</dd>`).join("");
  $("conteudo").innerHTML = `<p><strong>${escapar(texto)}</strong></p><dl>${informacoes}</dl><p>${escapar(nota)}</p>`;
  $("detalhes").showModal();
};

// Conecta a tabela aos favoritos, à cópia e aos detalhes.
$("fonte").onclick = () => detalhes("Fonte de dados", nomeBase(), [
  ["Arquivos", incluidas.join(", ")],
  ["Aba", planilha],
  ["Cadastros", numero(base.length)],
  ["Última leitura", atualizado ? atualizado.toLocaleString("pt-BR") : "—"]
], "Adicione arquivos .xlsx em planilhas/produtos e clique em Atualizar. A aba PRODUTOS precisa de Produto, Código e Depósito na linha 5. Após salvar no Excel, clique em Atualizar. O grupo usa a primeira palavra, sem acentos e com abreviações padronizadas. Semelhantes têm palavras equivalentes em outra ordem ou grafia. Confira as medidas antes de decidir. Descrições repetidas são nomes iguais em duas ou mais linhas da base, contados uma vez, sem diferenciar maiúsculas e minúsculas.");

$("linhas").onclick = async evento => {
  const botao = evento.target.closest("button");
  if (!botao) return;
  const item = resultado[botao.closest("tr").dataset.indice];
  if (!item) return;

  if (botao.matches(".favorito")) {
    if (favoritos.has(item.chave)) favoritos.delete(item.chave);
    else favoritos.add(item.chave);

    const listaAtiva = $("lista").value;
    if (listaAtiva) {
      listas.set(listaAtiva, [...favoritos]);
      salvar("listas", JSON.stringify([...listas]));
    } else {
      salvar("favoritos", JSON.stringify([...favoritos]));
    }

    contarFavoritos();
    if (aba === "favoritos") resultado = resultado.filter(p => favoritos.has(p.chave));
    tabela();
  } else if (botao.matches(".codigo")) {
    try {
      await navigator.clipboard.writeText(item.codigo);
      avisar(item.codigo + " copiado.");
    } catch {
      window.prompt("Copie o código com Ctrl+C", item.codigo);
    }
  } else if (botao.matches(".etiqueta")) {
    alternarFiltro("grupo", item.grupo);
  } else {
    const nome = item.produto.toUpperCase();
    const iguais = base.filter(p => p !== item && p.produto.toUpperCase() === nome);
    const nota = item.repetida
      ? "Outros registros com a mesma descrição — " + iguais.map(referencia).join(", ")
      : item.produto ? "Esta descrição aparece uma vez na base selecionada." : "Descrição ausente na planilha.";
    detalhes("Detalhes do produto", item.produto, [
      ["Código", item.codigo],
      ["Grupo", rotulo(item.grupo)],
      ["Depósito", item.deposito],
      ["Arquivo", item.origem],
      ["Linha no Excel", String(item.linha)]
    ], nota + (item.similar ? " Possíveis semelhantes para revisar — " + item.pares.map(p => `${referencia(p)} · ${p.produto}`).join(" | ") : ""));
  }
};

function selos(p) {
  return [
    [p.inativo, "Inativado"],
    [p.repetida, "Repetida"],
    [p.similar, "Semelhante"],
    [p.ausente, "Incompleto"],
    [p.duplicado, "Código repetido"]
  ]
    .filter(([ativo]) => ativo)
    .map(([, nome]) => `<small class="selo">${nome}</small>`)
    .join("");
}

const listas = new Map(lerLocal("listas", []));

const atualizarListas = (selecionar = "") => {
  salvar("listas", JSON.stringify([...listas]));
  opcoes("lista", "Principal", [...listas.keys()]);
  $("lista").value = selecionar;
  $("lista").onchange();
};

function iniciarListas() {
  opcoes("lista", "Principal", [...listas.keys()]);
  $("lista").value = lerLocal("listaAtiva", "") || "";
  if ($("lista").selectedIndex < 0) $("lista").value = "";
  if ($("lista").value) favoritos = new Set(listas.get($("lista").value));
  $("excluirLista").hidden = !$("lista").value;
}

$("lista").onchange = () => {
  const nome = $("lista").value;
  favoritos = new Set(nome ? listas.get(nome) : lerLocal("favoritos", []));
  salvar("listaAtiva", JSON.stringify(nome));
  $("excluirLista").hidden = !nome;
  contarFavoritos();
  aplicar();
};

$("novaLista").onclick = () => {
  const nome = prompt("Nome da lista de favoritos")?.trim();
  if (!nome) return;
  if (listas.has(nome) || nome.toLowerCase() === "principal") return avisar("Esta lista já existe.");
  listas.set(nome, []);
  atualizarListas(nome);
  avisar("Use as estrelas para adicionar produtos à lista.");
};

$("excluirLista").onclick = () => {
  if (!confirm("Excluir esta lista e suas marcações?")) return;
  listas.delete($("lista").value);
  atualizarListas("");
};

$("pdf").onclick = () => {
  let repetidas = 0, inativos = 0;
  const linhas = resultado.map(p => {
    if (p.repetida) repetidas++;
    if (p.inativo) inativos++;
    return `<tr><td>${escapar(p.codigo)}</td><td>${escapar(p.produto)} ${selos(p)}${mostrarOrigem(p)}</td><td>${escapar(p.grupo)}</td><td>${escapar(p.deposito)}</td><td>${p.linha}</td></tr>`;
  }).join("");

  const filtrosAtivos = Array.from(
    document.querySelectorAll('#ativos [data-remover]:not([data-remover="todos"])'),
    b => b.textContent.trim()
  ).join(" · ");

  $("relatorio").innerHTML = `<h1>MNM · ${titulos[aba]} · ${escapar(nomeBase())}</h1>
    <p>${new Date().toLocaleString("pt-BR")} · ${numero(resultado.length)} cadastros · ${numero(repetidas)} com repetição · ${numero(inativos)} inativados</p>
    <p>${escapar(filtrosAtivos)}</p><table><thead><tr><th>Código</th><th>Produto</th><th>Grupo</th><th>Depósito</th><th>Linha</th></tr></thead><tbody>${linhas}</tbody></table>`;
  window.print();
};

window.addEventListener("afterprint", () => $("relatorio").replaceChildren());