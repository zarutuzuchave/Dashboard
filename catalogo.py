from collections import Counter

from dependencias import load_workbook
from configuracoes import ABA, COLUNAS, LINHA_CABECALHO, PLANILHA


def ler_produtos():
    planilha = load_workbook(PLANILHA, read_only=True, data_only=True)
    try:
        if ABA not in planilha.sheetnames:
            raise ValueError(f"A aba {ABA} não existe.")
        folha = planilha[ABA]
        cabecalhos = [celula.value for celula in folha[LINHA_CABECALHO]]
        indices = {titulo: cabecalhos.index(titulo) for titulo in COLUNAS}

        dados = []
        # Mantém o número original da linha para localizar produtos no Excel.
        for numero_linha, valores in enumerate(
            folha.iter_rows(min_row=LINHA_CABECALHO + 1, values_only=True),
            start=LINHA_CABECALHO + 1,
        ):
            registro = {
                COLUNAS[titulo]: str(valores[indice] if indice < len(valores) and valores[indice] is not None else "").strip()
                for titulo, indice in indices.items()
            }
            if any(registro[coluna] for coluna in COLUNAS.values()):
                registro["linha"] = numero_linha
                dados.append(registro)
    finally:
        planilha.close()

    nomes = [registro["produto"].upper() for registro in dados]
    grupos = [nome.split(maxsplit=1)[0] if nome else "" for nome in nomes]
    contagem_grupos = Counter(grupo for grupo in grupos if grupo)
    contagem_nomes = Counter(nome for nome in nomes if nome)
    for registro, nome, grupo in zip(dados, nomes, grupos):
        registro["grupo"] = grupo
        registro["tamanho"] = contagem_grupos.get(grupo, 0)
        registro["repetida"] = bool(nome) and contagem_nomes[nome] > 1
    return dados
