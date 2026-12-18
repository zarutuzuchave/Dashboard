"use strict";
// Carrega os produtos e atualiza os filtros da página.
const carregar = async () => {
  $("atualizar").disabled = true;
  $("atualizar").setAttribute("aria-busy", "true");
  document.body.classList.add("carregando");
  $("aviso").hidden = true;
  $("hora").textContent = "Lendo planilha…";
  try {
    const resposta = await fetch("/api/produtos", { cache: "no-store" });
    const dados = await resposta.json();
    if (!resposta.ok) throw new Error(dados.erro);

    base = dados.produtos;
    for (const item of base) {
      item.busca = normalizar(item.produto + " " + item.codigo);
      item.faixa = item.grupo ? String(faixaDe(item.tamanho)) : "";
      item.chave = item.codigo || "linha-" + item.linha;
    };

    const depositos = unicos(base.map(p => p.deposito)).sort(comparar);
    opcoes("deposito", "Todos os depósitos", depositos);
    opcoes("grupo", "Todos os grupos", unicos(base.map(p => p.grupo)).sort(comparar));
    opcoes("faixa", "Todos os tamanhos", faixas);
    $("local").textContent = depositos.length === 1 ? "Depósito " + depositos[0] : numero(depositos.length) + " depósitos";
    $("nomeArquivo").textContent = dados.arquivo;
    planilha = dados.aba;
    $("fonte").disabled = false;
    if (atualizado) avisar("Dados atualizados.");
    atualizado = new Date();
    $("hora").textContent = "Atualizado às " + atualizado.toLocaleTimeString("pt-BR", {hour: "2-digit", minute: "2-digit"});
    contarFavoritos();
    aplicar();
  } catch (erro) {
    $("aviso").textContent = erro instanceof TypeError || erro instanceof SyntaxError
      ? "Sem conexão com o servidor local. Execute python app.py e abra http://127.0.0.1:5000."
      : erro.message;
    $("aviso").hidden = false;
    $("hora").textContent = atualizado ? "Falha ao atualizar. Dados anteriores em exibição." : "Dados indisponíveis";
  } finally {
    $("atualizar").disabled = false;
    $("atualizar").removeAttribute("aria-busy");
    document.body.classList.remove("carregando");
  }
}

