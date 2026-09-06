# 🛡️ Bot Anti-Raid — Discord

Bot de moderação para Discord feito em [discord.js](https://discord.js.org/) v14, com um sistema de **canal armadilha (honeypot)**: qualquer membro que mandar mensagem nesse canal é automaticamente punido, sem precisar de moderador olhando 24h.

## Como funciona

1. Você define um **canal armadilha** (ex: um canal escondido ou com nome enganoso, tipo `#cargos-vip`).
2. Qualquer membro comum que mandar mensagem nesse canal:
   - tem a mensagem deletada na hora;
   - recebe uma **DM de aviso** (texto + imagem);
   - leva um **strike** e é punido de acordo com o número de strikes:

   | Strike | Punição |
   |--------|---------|
   | 1º | Timeout de 1 hora |
   | 2º | Timeout de 24 horas |
   | 3º | Ban permanente |

3. Administradores e cargos na **whitelist** não são afetados pela armadilha.
4. Se um canal de log for configurado, cada punição gera um embed no canal com usuário, strike e punição aplicada.
5. O bot também entra automaticamente em uma call de voz configurada ao iniciar (opcional).

> ⚠️ Os strikes ficam guardados em memória — se o bot reiniciar, os contadores zeram. Ainda não há banco de dados.

## Comandos

Todos os comandos abaixo exigem a permissão **Gerenciar Servidor**, exceto `/stats`.

- `/config trap <canal>` — define o canal armadilha
- `/config voice <canal>` — define a call em que o bot entra automaticamente
- `/config log <canal>` — define o canal onde os logs de punição são enviados
- `/whitelist add <cargo>` — isenta um cargo da armadilha
- `/whitelist remove <cargo>` — remove a isenção de um cargo
- `/whitelist list` — lista os cargos isentos
- `/stats` — mostra estatísticas do servidor (qualquer membro pode usar)

## Requisitos

- [Node.js](https://nodejs.org/) 18 ou superior
- Uma aplicação/bot criado no [Discord Developer Portal](https://discord.com/developers/applications)

## Instalação

```bash
git clone <url-do-seu-repositorio>
cd bot-anti-raid
npm install
```

Crie um arquivo `.env` na raiz do projeto (use o `.env.example` como base) com:

```env
TOKEN_BOT=seu_token_do_bot
ID_CANAL_1=id_do_canal_armadilha_do_servidor_1
ID_CALL_1=id_da_call_do_servidor_1
ID_CANAL_2=id_do_canal_armadilha_do_servidor_2
ID_CALL_2=id_da_call_do_servidor_2
WHITELIST_ROLES=id_cargo_1,id_cargo_2
```

- `ID_CANAL_*` / `ID_CALL_*` são opcionais e servem só para já deixar o bot configurado em servidores fixos ao iniciar. Também dá pra configurar tudo depois pelo comando `/config`.
- `WHITELIST_ROLES` aceita vários IDs de cargo separados por vírgula.

Ative os seguintes **intents** na aba "Bot" do Developer Portal:
- `SERVER MEMBERS INTENT`
- `MESSAGE CONTENT INTENT`

## Rodando o bot

```bash
npm start
```

## Estrutura do projeto

```
├── assets/
│   └── aviso.png       # imagem enviada por DM para quem cai na armadilha
├── index.js             # lógica principal do bot
├── package.json
└── .env                 # variáveis de ambiente (não versionado)
```

## ⚠️ Segurança

- **Nunca** suba o arquivo `.env` para o repositório — ele contém o token do bot.
- O token do bot dá controle total sobre ele. Se algum dia ele vazar, gere um novo token imediatamente no Developer Portal (aba Bot → Reset Token).

## Tecnologias

- [discord.js](https://www.npmjs.com/package/discord.js)
- [@discordjs/voice](https://www.npmjs.com/package/@discordjs/voice)
- [dotenv](https://www.npmjs.com/package/dotenv)
