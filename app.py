"""Dashboard local do catálogo MNM. Inicie com python app.py."""

import asyncio
from pathlib import Path
from zipfile import BadZipFile

import pandas as pd
from aiohttp import web

PASTA = Path(__file__).resolve().parent
PLANILHA = PASTA / "COD_MNM2.xlsx"
ABA = "PRODUTOS"
LINHA_CABECALHO = 5
COLUNAS = {"Produto": "produto", "Código": "codigo", "Depósito": "deposito"}


def ler_produtos():
    dados = pd.read_excel(
        PLANILHA, sheet_name=ABA, header=LINHA_CABECALHO - 1,
        usecols=list(COLUNAS), dtype=str, keep_default_na=False, engine="openpyxl"
    ).rename(columns=COLUNAS)

    for coluna in COLUNAS.values():
        dados[coluna] = dados[coluna].fillna("").str.strip()

    # Preserve a linha original para localizar cada cadastro no Excel.
    dados = dados.loc[dados.ne("").any(axis=1)].copy()
    dados["linha"] = dados.index + LINHA_CABECALHO + 1
    nomes = dados["produto"].str.upper().replace("", pd.NA)
    dados["grupo"] = nomes.str.split(n=1).str[0].fillna("")
    dados["tamanho"] = dados["grupo"].map(dados["grupo"].value_counts())
    dados.loc[dados["grupo"] == "", "tamanho"] = 0
    dados["repetida"] = nomes.notna() & nomes.duplicated(keep=False)
    return dados.to_dict(orient="records")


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
