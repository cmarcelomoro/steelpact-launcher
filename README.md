<p align="center"><img src="./app/assets/images/SealCircle.png" width="160" height="160" alt="SteelPact Launcher"></p>

<h1 align="center">SteelPact Launcher</h1>

<p align="center">
  <a href="https://github.com/cmarcelomoro/steelpact-launcher/actions"><img src="https://img.shields.io/github/actions/workflow/status/cmarcelomoro/steelpact-launcher/build.yml?branch=main&style=for-the-badge" alt="Build"></a>
  <a href="https://github.com/cmarcelomoro/steelpact-launcher/releases/latest"><img src="https://img.shields.io/github/v/release/cmarcelomoro/steelpact-launcher?style=for-the-badge" alt="Latest Release"></a>
  <a href="https://github.com/cmarcelomoro/steelpact-launcher/releases"><img src="https://img.shields.io/github/downloads/cmarcelomoro/steelpact-launcher/total.svg?style=for-the-badge" alt="Downloads"></a>
</p>

<p align="center">Launcher oficial do servidor <strong>SteelPact</strong> (Minecraft 1.20.1 Forge). Baixa o modpack, o Java e as atualizações automaticamente.</p>

## O que o launcher faz

- Gerencia contas Microsoft (OAuth 2.0) e offline, com troca rápida entre perfis.
- Sincroniza os mods e arquivos direto da distribuição oficial (`steelpact-distro`), removendo mods obsoletos automaticamente.
- Verifica atualizações do modpack e do feed de notícias em segundo plano (a cada 60 segundos e ao focar na janela).
- Valida e instala a versão correta do Java (64 bits) quando necessário.
- Permite criar instâncias customizadas vazias ao lado da instância principal do SteelPact.
- Suporte automático a português (pt-BR) e inglês (en-US).
- Atualização automática do próprio launcher via GitHub Releases.

## Downloads

Baixe a versão mais recente na aba [Releases](https://github.com/cmarcelomoro/steelpact-launcher/releases/latest).

| Plataforma | Arquivo |
| --- | --- |
| Windows x64 | `SteelPact-setup-VERSAO.exe` |
| macOS x64 | `SteelPact-setup-VERSAO-x64.dmg` |
| macOS arm64 | `SteelPact-setup-VERSAO-arm64.dmg` |
| Linux x64 | `SteelPact-setup-VERSAO.AppImage` |

## Console

Para abrir o console de diagnóstico dentro do launcher, pressione `Ctrl + Shift + I` e vá na aba **Console**.

## Desenvolvimento

Requisitos: [Node.js](https://nodejs.org/en/) v22.

```console
git clone https://github.com/cmarcelomoro/steelpact-launcher.git
cd steelpact-launcher
npm ci
npm start
```

Para gerar instaladores localmente:

| Plataforma | Comando |
| --- | --- |
| Windows x64 | `npm run dist:win` |
| macOS | `npm run dist:mac` |
| Linux x64 | `npm run dist:linux` |

Para rodar testes e lint:

```console
node --test test/custominstancemanager.test.js
npm run lint
```

## Licença e atribuição

Distribuído sob licença MIT (`LICENSE.txt`). Projeto baseado originalmente no código aberto sob licença MIT de Daniel D. Scalzi (Helios Launcher).
