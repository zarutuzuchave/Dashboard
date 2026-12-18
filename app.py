from dependencias import web
from configuracoes import PASTA
from rotas import api_produtos, estilos, pagina

app = web.Application()
app.router.add_get("/api/produtos", api_produtos)
app.router.add_static("/js/", PASTA / "js", show_index=False)
app.router.add_static("/styles/", PASTA / "styles", show_index=False)
app.router.add_get("/style.css", estilos)
app.router.add_get("/", pagina)
app.router.add_get("/index.html", pagina)

if __name__ == "__main__":
    web.run_app(app, host="127.0.0.1", port=5000)
