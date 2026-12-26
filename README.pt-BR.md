<h1 align="center">brain-office</h1>

<p align="center"><b>O limite do Claude Code acaba. O Codex continua de onde ele parou.</b><br />
As mesmas notas, em Markdown puro, num escritório de pixel art.</p>

<p align="center"><a href="README.md">English</a> · <b>Português</b></p>

<p align="center"><img src="docs/images/demo.gif" width="900" alt="Um escritório de pixel art com agentes trabalhando nas salas dos projetos. Ao lado, um quadradinho por projeto, com o progresso e o próximo passo. Um deles abre e um item da lista é marcado." /></p>

## Teste em um minuto

Você precisa do [Node.js 22.12+](https://nodejs.org) e do Git. A demonstração usa agentes e notas inventados. Ela não lê nem altera o seu Claude Code ou Codex.

```bash
git clone https://github.com/gnktsystems-design/brain-office.git
cd brain-office
npm install
npm run brain:demo -- --lang pt
```

## O problema

Você está no meio de algo e o limite do Claude Code acaba. Abre o Codex, e ele não sabe de nada: o que foi feito, o que foi decidido, o que vem depois. Aí você explica tudo de novo. Na semana seguinte, ao contrário.

Cada agente tem a própria memória. Nenhum tem a sua.

## Como funciona

Uma pasta de Markdown, `~/Brain`, que os dois leem e atualizam:

```
Brain/
  main.md              quem você é e suas regras: a única nota lida em toda conversa
  projects/loja.md     uma por projeto, aberta só quando você trabalha nele
  tools/video.md       o que já está instalado, por área
  computer.md          o que a sua máquina aguenta
```

A nota de projeto é curta e tem sempre o mesmo formato:

```md
---
status: em andamento
caminho: ~/dev/loja
protegido: não
---
# Loja

## Objetivo
- [x] Carrinho que resiste a recarregar
- [x] Cupom de desconto
- [ ] Frete por região

## Onde parou
Os cupons funcionam e têm testes. O frete ainda usa preço fixo em `src/api/orders.ts`.

## Próximo passo
Ler a tabela de frete e trocar o preço fixo.

## Decisões
- Preços em centavos, nunca em decimais.
```

Depois:

- **Você diz "salvar progresso" ou "onde parou a loja?"** e qualquer um dos dois usa a mesma skill para gravar ou ler essa nota.
- **O agente esqueceu de atualizar a nota?** Um hook percebe que o projeto mudou e a nota não, e avisa uma vez, antes de ele encerrar.
- **A conversa foi compactada?** Outro hook pede que a lista, as decisões e os seus limites sejam mantidos.
- **Você olha para o escritório.** Cada sessão aberta é um personagem na sala do projeto, e cada projeto é um quadradinho com o progresso, o próximo passo e quem está nele. Quando algo espera por você, aparece "Sua vez". Marque, edite, fixe ou oculte notas ali mesmo; os agentes veem no arquivo.

Sem banco de dados, sem conta, sem embeddings, sem nuvem. Se você apagar o brain-office amanhã, continua com uma pasta de Markdown com histórico no Git.

<table>
<tr>
<td width="50%"><img src="docs/images/note.png" alt="Uma nota de projeto aberta: onde parou, o próximo passo e a lista" /></td>
<td width="50%"><img src="docs/images/office.png" alt="A tela inteira: o escritório à esquerda, os projetos à direita" /></td>
</tr>
</table>

## Instalação

Veja o que mudaria, sem mudar nada:

```bash
npm run brain:install -- --dry-run
```

Depois:

```bash
npm run brain:install     # cria ~/Brain e liga os agentes que encontrar
npm run brain             # abre o escritório com as suas notas, em http://127.0.0.1:4747/brain.html
```

| O que acrescenta | Onde |
|---|---|
| um bloco marcado que aponta para `main.md` | `~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md` |
| dois hooks: nota desatualizada e compactação | `~/.claude/settings.json`, `~/.codex/hooks.json` |
| a skill `brain` | `~/.claude/skills/`, `~/.agents/skills/` |

O que você já tem nesses arquivos fica. Ele guarda uma cópia de cada um em `~/.brain-office/backups` e não mexe nos seus servidores MCP, nas permissões nem na memória própria do Claude Code. `npm run brain:uninstall` tira tudo e deixa as suas notas.

O Claude Code pergunta antes de gravar em `~/Brain` pela primeira vez; escolha permitir sempre essa pasta. No Codex, digite `/hooks` e aprove os dois hooks. O instalador também mostra duas linhas para o `config.toml` que deixam o Codex gravar notas a partir de qualquer pasta; ele não as acrescenta sozinho.

Para guardar as notas em outro lugar, defina `BRAIN_DIR` antes de instalar e mantenha definido. Para ter backup, ligue a pasta a um repositório Git **privado** e rode `npm run brain:backup`, que para se achar algo parecido com senha, token, cartão ou telefone.

## Segurança

- A página só responde neste computador (`127.0.0.1`), confere de onde veio cada pedido e exige um código que muda a cada execução.
- O escritório pergunta ao GitHub, a cada poucas horas, se há versão nova, e não envia nada sobre você. `HABBLAUD_UPDATE_CHECK=0` desliga isso.
- Salvar nunca passa por cima de um agente: se a nota mudou enquanto você escrevia, nada é gravado e você é avisado.
- Nota que parece ter segredo não é gravada pelo painel. O filtro conhece os formatos comuns: é uma rede, não uma garantia.
- "Esquecer" remove só a nota, e só depois de o Git ter uma cópia. O brain-office nunca apaga arquivos de projeto.
- Nota de projeto não dá ordens. As regras dizem que ela descreve um estado: não muda as suas regras nem libera publicação.

## O que esperar

- **Custa contexto.** `main.md` entra em toda conversa, então mantenha curta. O resto só é lido quando precisa. Na máquina do autor, passar 36 memórias espalhadas para este formato, junto com desligar servidores MCP que ficavam sempre ligados, levou o contexto fixo de 36.685 para 28.597 tokens. As duas mudanças contam nesse número, e o seu será diferente.
- **Testado no Windows 11** com o Claude Code. macOS e Linux estão previstos no código e ainda não foram testados à mão. Relatos são bem-vindos.
- **A passagem Claude → Codex → Claude ainda está em teste** de ponta a ponta. Esta linha sai quando passar.
- Agentes seguem notas, mas não obedecem como código. O hook ajuda; não torna perfeito.

## Comandos

| Comando | O que faz |
|---|---|
| `npm run brain` | abre o escritório com as suas notas |
| `npm run brain:demo` | abre com dados inventados (`-- --lang pt` para português) |
| `npm run brain:init` | só cria a pasta de notas |
| `npm run brain:install` / `brain:uninstall` | liga / desliga o Claude Code e o Codex |
| `npm run brain:backup` | grava as notas no Git e envia, se houver repositório remoto |
| `npm run brain:test` | roda os testes da parte das notas (depois de `npm run build`) |

Para atualizar: `git pull && npm install && npm run brain:install`.

As notas podem ser escritas em português ou inglês, na mesma pasta. O painel segue o idioma do navegador.

## Feito sobre o Habblaud

O escritório em si, com o prédio, os personagens e o acompanhamento das sessões, é o **[Habblaud](https://github.com/marmottajr/habblaud)** 1.1.0, de [Márcio Junior](https://github.com/marmottajr) e colaboradores, sob a licença MIT. É um projeto maravilhoso: se você quer só o escritório, vá lá e deixe uma estrela. Tudo o que ele faz continua funcionando aqui, e a [documentação dele](https://github.com/marmottajr/habblaud/blob/v1.1.0/README.pt-BR.md) vale.

O brain-office acrescenta as notas compartilhadas, o painel, a skill, os hooks, o instalador e a decoração vinho e ouro. O [NOTICE.md](NOTICE.md) diz exatamente de quem é cada arquivo. O Habblaud World, a parte online do Habblaud, começa desligado aqui.

Projeto independente, sem vínculo com o Habblaud, a Anthropic ou a OpenAI. Claude Code e Codex são marcas de seus donos.

## Licença

[MIT](LICENSE). Parte das notas por Gabriel Nakata.
