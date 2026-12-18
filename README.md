# Dashboard MNM

O servidor local usa a biblioteca padrão do Python. A única dependência direta é openpyxl para ler e exportar Excel. O pip instala automaticamente a dependência indireta et-xmlfile.

## Abrir no Windows

1. Instale Python 3.11 a 3.14 com pip. A versão testada foi 3.14.10.
2. Copie a pasta do projeto incluindo planilhas, js, css e assets. Deixe .venv e __pycache__ no computador antigo.
3. Dê dois cliques em Iniciar.cmd. Se as versões necessárias estiverem ausentes, o iniciador cria .venv e usa a internet para instalar os pacotes. Mantenha o terminal aberto.
4. O navegador abre em http://127.0.0.1:5000. Para encerrar, pressione Ctrl+C no terminal.

Depois da instalação, selecione o Python com openpyxl no VS Code e use F5 na configuração Iniciar Dashboard MNM. Também é possível executar `python app.py --abrir` na pasta do projeto. Com as dependências instaladas, `python app.py` inicia apenas o servidor. Use uma instância por vez.

## Dados e uso

Coloque os arquivos .xlsx em `planilhas/produtos/`. A aba PRODUTOS deve ter Produto, Código e Depósito na linha 5. Salve e clique em **Atualizar** para detectar novos arquivos e reler os que mudaram. A lista também é atualizada ao abrir o painel. Arquivos temporários do Excel são ignorados.

Escolha um arquivo no topo ou **Todas as bases**. A consolidação preserva cada linha e mostra o arquivo de origem na tabela, nos detalhes e no PDF. Códigos únicos são contados uma vez e as repetições são calculadas sobre a seleção completa. Arquivos incompatíveis geram avisos sem impedir a consulta aos válidos. Ao selecionar uma base inválida, a última leitura válida continua visível.

Os nomes dos arquivos identificam as bases. Renomear um arquivo inicia um histórico separado. As listas de favoritos são comuns, mas cada estrela identifica a base e o código, usando a linha quando faltar código ou houver repetição no mesmo arquivo. Consultas salvas são independentes por seleção. O histórico usa IndexedDB no navegador e preserva o histórico anterior de COD_MNM2.xlsx. O arquivo antigo na raiz é aceito por compatibilidade apenas quando não há um COD_MNM2.xlsx em planilhas/produtos.

Nesta versão só a categoria produtos é processada. Outras categorias precisam de leitor, validação e indicadores próprios.

O painel usa a primeira palavra como grupo. Descrições iguais, ignorando maiúsculas e minúsculas, aparecem em Duplicidades. Confira medidas e especificações antes de decidir se dois cadastros representam o mesmo produto.

Pesquise por produto ou código. Para vários códigos MNM, separe por vírgulas, espaços ou ponto e vírgula. As estrelas ficam no navegador e não acompanham a pasta.

## Verificação

Execute `python -m unittest` com as dependências instaladas. Se o iniciador criou o ambiente no Windows, use `.venv\Scripts\python.exe -m unittest`. Os testes utilizam arquivos temporários de teste.

## Versão portátil para Windows x64

Extraia Dashboard-MNM.zip em uma pasta própria. Abra Dashboard.exe e mantenha a janela do servidor aberta durante o uso. Para encerrar, pressione Ctrl+C nela. Mantenha a pasta planilhas ao lado do executável. Para atualizar uma instalação existente, preserve sua planilha e substitua apenas o executável. Não execute duas versões simultaneamente na porta 5000.

Para recompilar a partir da raiz do projeto com PyInstaller e Pillow instalados, execute:

```
python -m PyInstaller --onefile --console --name Dashboard --icon assets/logo.jpeg --add-data "index.html:." --add-data "css:css" --add-data "js:js" --add-data "assets:assets" app.py
```

## Consultas e auditoria

- Em Filtros, digite um grupo e clique em Adicionar grupo para combinar vários. A opção Salvar inclui a busca. Escolha um filtro salvo para reaplicá-lo.
- O painel normaliza a primeira palavra sem acentos e aplica o dicionário ABREVIACOES em catalogo.py. Confira as equivalências antes de usar as contagens para decisões cadastrais. A descrição original é preservada.
- Semelhantes são descrições diferentes que coincidem após normalizar acentos, espaços, o grupo e a ordem das palavras. A indicação exige revisão das medidas e da função de cada peça. Clique no produto para ver os candidatos.
- A situação Inativados corresponde à descrição INATIVADO. Incompletos têm código, descrição ou depósito ausente. As etiquetas usam a base inteira e os totais acompanham a seleção.
- Escolha uma lista antes de marcar estrelas. Cada lista tem suas próprias marcações. A lista Principal mantém os favoritos antigos.
- O histórico começa na primeira leitura e compara descrição e depósito por código. Códigos ausentes ou repetidos usam a linha. Mostra as últimas dez versões observadas, até cem detalhes por versão. Alterações entre duas leituras não são monitoradas.
- Histórico, filtros e listas ficam no armazenamento local deste navegador. Limpar os dados do site apaga essas informações.
- Em Relatório PDF, escolha Salvar como PDF no diálogo de impressão. O relatório inclui todas as páginas filtradas. Para reduzir o tamanho, filtre antes de imprimir.

## Ícones

Os 16 ícones da interface são da coleção [Tabler Icons 3.59.0](https://github.com/tabler/tabler-icons), variante Outline. Os SVGs e a licença MIT ficam em assets/. Para substituir um desenho, preserve o grupo com id="icone" e o nome do arquivo.
