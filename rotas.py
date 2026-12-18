import asyncio
from zipfile import BadZipFile

from catalogo import ler_produtos
from configuracoes import ABA, LINHA_CABECALHO, PASTA, PLANILHA, VIEWS
from dependencias import web

# Liga os marcadores da página aos fragmentos HTML.
FRAGMENTOS = {
    "<mnm-icons></mnm-icons>": "icones.html",
    "<mnm-header></mnm-header>": "cabecalho.html",
    "<mnm-metrics></mnm-metrics>": "metricas.html",
    "<mnm-charts></mnm-charts>": "graficos.html",
    "<mnm-catalog></mnm-catalog>": "catalogo.html",
    "<mnm-dialogs></mnm-dialogs>": "dialogos.html",
}


async def api_produtos(request):
    # Traduz falhas conhecidas em mensagens úteis para a interface.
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
    # Monta a página juntando os fragmentos com o HTML principal.
    html = (PASTA / "index.html").read_text(encoding="utf-8")
    for marcador, arquivo in FRAGMENTOS.items():
        fragmento = (VIEWS / arquivo).read_text(encoding="utf-8")
        html = html.replace(marcador, fragmento)
    return web.Response(text=html, content_type="text/html")


async def estilos(request):
    return web.FileResponse(PASTA / "style.css")
