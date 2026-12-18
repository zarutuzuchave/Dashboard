"""Dashboard local do catálogo MNM. Inicie com python app.py."""

import asyncio
import importlib
from collections import Counter
from pathlib import Path
from zipfile import BadZipFile

try:
    load_workbook = importlib.import_module("openpyxl").load_workbook
    web = importlib.import_module("aiohttp.web")
except ModuleNotFoundError as erro:
    dependencia = erro.name or "openpyxl/aiohttp"
    raise SystemExit(
        f"Dependência ausente: {dependencia}. Instale com: "
        "python -m pip install openpyxl aiohttp"
    ) from erro

PASTA = Path(__file__).resolve().parent
PLANILHA = PASTA / "COD_MNM2.xlsx"
ABA = "PRODUTOS"
LINHA_CABECALHO = 5
COLUNAS = {"Produto": "produto", "Código": "codigo", "Depósito": "deposito"}

def ler_produtos():
    planilha = load_workbook(PLANILHA, read_only=True, data_only=True)
    try:
        if ABA not in planilha.sheetnames:
            raise ValueError(f"A aba {ABA} não existe.")
        folha = planilha[ABA]
        cabecalhos = [celula.value for celula in folha[LINHA_CABECALHO]]
        indices = {}
        for titulo in COLUNAS:
            if titulo not in cabecalhos:
                raise ValueError(f"Título ausente: {titulo}")
            indices[titulo] = cabecalhos.index(titulo)

        dados = []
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


async def api_produtos(request):
    try:
        produtos = await asyncio.to_thread(ler_produtos)
    except FileNotFoundError:
        erro = f"Coloque {PLANILHA.name} na mesma pasta de app.py e clique em Atualizar."
    except PermissionError:
        erro = "Não foi possível abrir a planilha. Feche o arquivo no Excel e tente novamente."
    except (ValueError, KeyError):
        erro = (f"Confira a aba {ABA} e os títulos da linha {LINHA_CABECALHO} "
                "(Produto, Código e Depósito).")
    except (BadZipFile, OSError):
        erro = "Não foi possível ler a planilha. Salve um arquivo .xlsx válido e tente novamente."
    else:
        return web.json_response(
            {"arquivo": PLANILHA.name, "aba": ABA, "produtos": produtos},
            headers={"Cache-Control": "no-store"}
        )
    return web.json_response({"erro": erro}, status=422)


async def pagina(request):
    # Só os três arquivos da interface ficam acessíveis pelo navegador.
    return web.FileResponse(PASTA / (request.path[1:] or "index.html"))


app = web.Application()
app.router.add_get("/api/produtos", api_produtos)
for rota in ("/", "/index.html", "/style.css", "/script.js"):
    app.router.add_get(rota, pagina)

if __name__ == "__main__":
    web.run_app(app, host="127.0.0.1", port=5000)
