"use strict";
// Renderiza os produtos da página atual.
const tabela = () => {
  const limite = Number($("limite").value);
  const total = resultado.length;
  $("exportar").disabled = !total;
  $("contagem").textContent = numero(total);
  const paginas = Math.max(1, Math.ceil(total / limite));
  pagina = Math.min(pagina, paginas);
  const inicio = (pagina - 1) * limite;
  const fim = Math.min(inicio + limite, total);
  $("linhas").innerHTML = resultado.slice(inicio, fim).map((p, i) => {
    const favorito = favoritos.has(p.chave);
    const acao = favorito ? "Remover dos favoritos" : "Adicionar aos favoritos";
    return `<tr data-indice="${inicio + i}">
      <td>${p.codigo ? `<button class="codigo" title="Copiar código">${escapar(p.codigo)} ${icone("copiar")}</button>` : "—"}</td>
      <td><button class="produto" title="Ver detalhes">${escapar(p.produto || "Sem descrição")}</button></td>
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
  pagina = Number(botao.dataset.pagina);
  tabela();
  $("nomeTabela").scrollIntoView({block: "start"});
};
$("limite").onchange = () => { pagina = 1; tabela(); };

