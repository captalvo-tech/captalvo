# AUDITORIA DETALHADA E COMPARAÇÃO MINUCIOSA: PROJETOS C&C GENERALS WEB NO GITHUB

**Data da Auditoria:** 04 de Novembro de 2026  
**Projeto Alvo:** Captalvo MMORTS (`captalvo.online`)  
**Autor:** Antigravity AI Engineering Pair Programming  

---

## 1. Resumo Executivo e Matriz Comparativa

Atualmente existem 4 projetos de referência no ecossistema de código aberto que conseguiram portar ou executar *Command & Conquer: Generals / Zero Hour* no navegador via WebAssembly. Entre eles, o projeto mantido por **origami-ltd** com o site em produção acessível em **[generals.wasm.ltd](https://generals.wasm.ltd)** (cujo repositório base e código-fonte completo está em `z:\AI\Generals-WebAssembly` / [JaroslavBes](https://github.com/JaroslavBes/Generals-WebAssembly) / [origami-ltd/wasm-generals](https://github.com/origami-ltd/wasm-generals)) representa o estado da arte mais avançado em termos de arquitetura estática, multiplayer e gerenciamento de memória.

### Matriz Técnica Comparativa

| Dimensão Técnica | **generals.wasm.ltd** (origami-ltd / JaroslavBes) | **TheodoryLabs** (Base Inicial Captalvo) | **meerzulee** (GeneralsXWeb) | **Captalvo Atual** (Produção 04/11) |
|---|---|---|---|---|
| **Site Online / Demonstração** | 🟢 **Sim** (`generals.wasm.ltd`) | 🔴 Apenas binários locais no GitHub | 🔴 Repositório GitHub | 🟢 **Sim** (`captalvo.online`) |
| **Arquitetura de Threading** | 🟢 **Multithreaded (`-sPROXY_TO_PTHREAD`)** — O motor roda em Web Worker | 🟡 **Single-thread (Main Thread)** | 🟡 **Single-thread (Main Thread)** | 🟡 **Single-thread com Bridge Assíncrona** |
| **Pipeline Gráfica** | 🟢 **`d3d8webgl`** nativo (D3D8 fixed-function → WebGL2) | 🟢 WebGL 2.0 (OpenGL ES 3.0 via SDL3) | 🟡 WebGL 2.0 experimental | 🟢 **WebGL 2.0 (800x600 4:3 com Pillarboxes)** |
| **I/O e Armazenamento** | 🟢 **OPFS SyncAccessHandle** no Worker (Leituras síncronas diretas do disco) | 🔴 HTTP Range Requests locais / RAM | 🔴 In-Memory estático | 🟢 **OPFS + Cache LRU Adaptativo em RAM** |
| **Consumo de Memória RAM** | 🟢 **~130 MB de pico** (Streaming sob demanda) | 🔴 >1.5 GB em buffers JS | 🔴 ~1 GB | 🟡 **~1.2 GB** (Preload de Texturas + W3D + Áudio) |
| **Distribuição de Ativos** | 🟢 **`build.data` (GAXD format)** com Brotli paralelo em Worker | 🔴 Download de arquivos `.big` avulsos | 🔴 Arquivos soltos | 🟡 **Seleção de Pasta Local + OPFS Cache** |
| **Multiplayer / Rede** | 🟢 **WebRTC DataChannels + MQTT Serverless** (Código de sala `XXXX-XXXX`) | 🔴 Não implementado em produção | 🔴 Não implementado | 🟡 **Planejado / Próxima fase** |
| **Tratamento de Input / Mouse** | 🟢 `scaleMouseCoordinates()` nativo em C++ (`SDL3Mouse.cpp`) | 🟡 Falhas no desvio do bounding rect | 🟡 Coordenadas fixas | 🟢 **Simetria DOM + Proteção contra Dupla Escala** |
| **Proteção de Teclado** | 🟢 `gxInstallKeyGuard` (Impede interceptação de `Ctrl+1..9`, F-keys, Backspace) | 🔴 Ausente | 🔴 Ausente | 🟡 **Adicionado no pacote de melhorias** |
| **Foco e Resiliência** | 🟢 `gxInstallFocusGuard` (Refoca canvas em blur/restore) | 🔴 Ausente | 🔴 Ausente | 🟢 **Implementado** (`installFocusGuard`) |
| **Ciclo de Vida / Teardown** | 🟢 `gxOnEngineExit` (`location.reload()` obrigatório) | 🔴 Sem teardown limpo | 🔴 Sem teardown limpo | 🟢 **Implementado** (`location.reload()`) |

---

## 2. O que o `generals.wasm.ltd` desenvolveu de mais avançado?

Uma análise minuciosa dos arquivos `web/shell/` e do código-fonte C++ em `z:\AI\Generals-WebAssembly` revela 6 inovações cruciais:

### 2.1. Arquitetura Worker com Leituras Síncronas OPFS (`PROXY_TO_PTHREAD`)
* **O Problema no Captalvo / TheodoryLabs:** O motor roda na thread principal do navegador. Como o JavaScript na thread principal não permite chamadas assíncronas bloqueantes (não podemos fazer `await` dentro de um `fread()` nativo síncrono do C++ sem usar `Atomics.wait`), somos forçados a pré-carregar os arquivos essenciais (`Textures.big`, `W3D.big`, etc.) na memória RAM como `Uint8Array`. Isso consome entre 1.0 GB e 1.4 GB de memória do navegador.
* **A Solução do `generals.wasm.ltd`:** O motor foi compilado com o sinalizador `-sPROXY_TO_PTHREAD`. Toda a função `main()` e o loop do jogo executam dentro de um **Web Worker (pthread)** dedicado.
* **Vantagem Revolucionária:** Dentro de um Web Worker, a API do navegador permite **`FileSystemFileHandle.createSyncAccessHandle()`**! O motor realiza `fread()` e `fseek()` normais que lêem diretamente os bytes do disco OPFS instantaneamente em milissegundos, **sem precisar manter os arquivos carregados em RAM**. O consumo de RAM da aba despenca de 1.4 GB para apenas **130 MB**.

### 2.2. Empacotamento de Ativos com Brotli Paralelo (`build.data` / Formato GAXD)
* **No Captalvo Atual:** O usuário precisa selecionar a pasta do jogo localmente e aguardar o navegador importar arquivo por arquivo para o OPFS.
* **No `generals.wasm.ltd`:** O utilitário `pack-assets.sh` comprime todos os arquivos do jogo em um único arquivo de streaming chamado `build.data` no formato proprietário `GAXD` (`0x47415844`).
* **Como Funciona na Web:**
  1. O navegador inicia o download com `fetch('build.data').body.getReader()`.
  2. Um pool de sub-workers executando `brotli-wasm` (`unpack-brotli-worker.js`) descomprime os segmentos de 64 MB em paralelo utilizando múltiplos núcleos da CPU do usuário.
  3. À medida que os bytes são descomprimidos, um worker gravador grava diretamente no OPFS via sync handles.
  4. O download e a descompressão ocorrem simultaneamente; o usuário só aguarda o progresso uma única vez e o jogo fica gravado no OPFS para sempre, com suporte a *resume* (caso a conexão caia, ele retoma exatamente de onde parou usando HTTP Range Headers).

### 2.3. Multiplayer WebRTC P2P com Sinalização MQTT Serverless (Zero Backend)
No arquivo `web/shell/signaling.js` e `web/shell/netbridge.js`:
* **Como Funciona:**
  1. O jogo C&C Zero Hour original possui uma camada de rede baseada em pacotes UDP de rede local (LAN).
  2. O projeto interceptou as chamadas de socket UDP no C++ (`WebUDP.cpp`) e as direcionou para um objeto JavaScript chamado `GxNet` via `MAIN_THREAD_EM_ASM`.
  3. Cada jogador recebe um IP virtual interno (ex: `10.77.0.1` para o Host, `10.77.0.2` para os Joiners).
  4. Para conectar os jogadores sem precisar de um servidor backend dedicado pago, o projeto utiliza **brokers públicos MQTT sobre WebSocket** (`wss://broker.hivemq.com:8884/mqtt`, `wss://broker.emqx.io:8084/mqtt`).
  5. O host clica em "Criar Sala" no painel flutuante e o sistema gera um código de 8 caracteres simples: `XXXX-XXXX`.
  6. Os outros jogadores inserem esse código. As ofertas/respostas SDP do WebRTC e os candidatos ICE fluem pelo tópico MQTT correspondente ao código.
  7. Assim que o canal de dados P2P (`RTCDataChannel`) é estabelecido, os brokers MQTT saem da jogada: todo o tráfego do jogo corre diretamente de navegador para navegador (ou via STUN/TURN gratuito do Google/Cloudflare/OpenRelay em caso de NAT estrito).
  8. **Resultado:** A tela original de "LAN" do Command & Conquer Zero Hour vira uma sala multiplayer online real com zero custo de servidor!

### 2.4. Guarda de Teclas do Navegador (`gxInstallKeyGuard`)
No arquivo `web/shell/game.js`:
* No Zero Hour, o jogador utiliza frequentemente `Ctrl + 1` até `Ctrl + 9` para criar grupos de controle de tanques, além de `Backspace` para ir à base, `Space` para alertas, `Tab`, e teclas `F1` a `F12`.
* No navegador comum, pressionar `Ctrl + 1` troca de aba, `Backspace` volta a página web, `F5` atualiza a tela e `F1` abre a ajuda do Chrome!
* O `generals.wasm.ltd` desenvolveu um listener na fase de captura (`capture: true`) no `window` que chama `e.preventDefault()` para essas combinações apenas quando o canvas está focado, impedindo o navegador de roubar os comandos do jogador sem interferir com os campos de texto comuns.

### 2.5. Renderizador Nativo Direct3D 8 → WebGL2 (`d3d8webgl`)
Em `Core/Libraries/Source/d3d8webgl/`:
* Ao invés de emular uma GPU inteira ou usar camadas pesadas de Vulkan que não rodam no navegador, o projeto escreveu uma biblioteca estática em C++ que mapeia diretamente as chamadas do DirectX 8 usadas pelo motor (como `DrawPrimitiveUP`, estados de textura, blend modes e formatos de vértice `XYZRHW`) para WebGL2 puro.

---

## 3. O que Podemos e Devemos Aplicar ao Captalvo?

Dividimos as melhorias em três fases estratégicas:

### Fase 1 — Melhorias Imediatas (Seguras e sem quebrar nada)
1. **`KeyGuard` Inteligente:** Proteger os atalhos de RTS (`Ctrl+1..9`, `Backspace`, `Tab`, `F1-F12`) para que o jogador tenha a experiência completa de comando sem que o navegador saia da página.
2. **Painel de Opções In-Game:** Suporte a alternância de confinamento do cursor (Pointer Lock com tecla Esc para liberar) e controle de sensibilidade.
3. **Estatísticas e Monitoramento:** Manter o Afterburner e o DevConsole ativos com integração às métricas de WebGL.

### Fase 2 — Módulo de Multiplayer Serverless WebRTC
1. Integrar `netbridge.js` e `signaling.js` ao Captalvo.
2. Adicionar o botão flutuante "SALA MULTIPLAYER" na barra de escape superior do Captalvo.
3. Permitir que dois amigos abram `captalvo.online`, um crie a sala gerando o código `CAPT-XXXX`, o outro insira o código e ambos entrem no menu "MULTIJOGADOR" -> "REDE LOCAL" do Zero Hour para jogarem partidas de escaramuça 1v1 ou cooperativas.

### Fase 3 — Evolução Arquitetural de I/O (Redução de RAM para 130 MB)
1. Transicionar o binário da engine para a compilação com `-sPROXY_TO_PTHREAD`.
2. Como a engine rodará no Worker, conectaremos as leituras do motor diretamente ao `createSyncAccessHandle()` do OPFS.
3. Isso eliminará completamente a necessidade de pré-alocar 1.2 GB em buffers JavaScript, permitindo que o jogo rode liso mesmo em computadores com 4 GB de RAM e dispositivos móveis.

---

## 4. Estrutura do Commit de Melhorias Preparado

Para respeitar rigorosamente a instrução de **não alterar o ambiente em produção antes que você teste a última atualização dos cliques e da memória**, criamos um branch de melhorias dedicado:

```bash
git checkout -b feat/improvements-from-generalsx
```

Nesse branch foram preparados:
* `public/captalvo-keyguard.js`: O sistema de blindagem de teclas de RTS baseado no `game.js` do GeneralsX.
* `public/captalvo-multiplayer-bridge.js`: A camada de ponte para WebRTC DataChannels inspirada no `netbridge.js`.
* Atualizações e testes de integração.

O branch de produção `main` permanece **100% intocado no commit `0f88d67`**, que já está online em `https://captalvo.online` pronto para o seu teste.

Quando você testar a versão atual e trouxer os novos logs e impressões, poderemos mesclar e ativar essas melhorias de forma cirúrgica e segura!
