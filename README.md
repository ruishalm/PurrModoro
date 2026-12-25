# PurrModoro 🐾🍅

Um **Idle Game + Timer Pomodoro** em pixel art para Windows e Web onde seu gatinho (ou até o **Dino Sem Wi-Fi**!) passeia em uma barrinha discreta perto do relógio enquanto você trabalha. A cada ciclo concluído você ganha moedinhas proporcionais ao tempo da task para desbloquear **móveis isométricos, mesas e prateleiras, temas de quarto, outros gatinhos, chapéuzinhos, amigos pets e comidinhas interativas**, organizando todo o quartinho em **diorama 2:1 com Drag & Drop livre** — com **Login Google, sincronização na nuvem (Firebase) e Ofensiva Diária**!

🌐 **Jogue ou teste direto no navegador**: https://purrrmodoro.web.app

---

## 📥 Download & Instalação (Windows)

### Opção 1 — Executável `.exe` Pronto (`v0.2.3`)

Baixe e execute direto no Windows sem precisar de Node.js pela página de [GitHub Releases](https://github.com/ruishalm/PurrModoro/releases):

- **[📦 Baixar Instalador (`PurrModoro-Setup.exe`)](https://github.com/ruishalm/PurrModoro/releases/latest/download/PurrModoro-Setup.exe)** — assistente de instalação com criação de atalhos na Área de Trabalho e no Menu Iniciar.
- **[🐾 Baixar Versão Portátil (`PurrModoro-Portable.exe`)](https://github.com/ruishalm/PurrModoro/releases/latest/download/PurrModoro-Portable.exe)** — executável único, basta baixar e abrir sem instalar.

> **Aviso do Windows SmartScreen**: por ser um projeto indie sem certificado pago de código, o Windows pode exibir *"O Windows protegeu o computador"*. Clique em **"Mais informações" → "Executar assim mesmo"**.

### Opção 2 — Rodar ou Gerar o `.exe` pelo Código-Fonte

Requer [Node.js](https://nodejs.org/) (v18+).

```bash
git clone https://github.com/ruishalm/PurrModoro.git
cd PurrModoro
```

- **Instalação com 1 Clique (`install_purrmodoro.bat`)**:
  - Instala automaticamente o Electron (se necessário).
  - Reseta qualquer progresso de testes anterior para uma **instalação limpa** (`100` moedinhas iniciais, **Mochi** + **Dino Sem Wi-Fi** e itens iniciais).
  - Cria atalhos com o ícone do gatinho na **Área de Trabalho**, **Menu Iniciar** e **Inicializar com o Windows (`Startup`)**, abrindo direto perto do relógio sem janela preta de prompt.
  - Para remover os atalhos depois (mantendo seu progresso atual salvo em `AppData`), rode **`uninstall_purrmodoro.bat`**.
- **Via Terminal (`npm`)**:
  ```bash
  # Instalar dependências
  npm install

  # Abrir o PurrModoro perto do relógio do Windows
  npm start

  # (Opcional) Reprocessar sprites a partir de Assets/
  npm run prepare-assets

  # Gerar PurrModoro-Setup.exe e PurrModoro-Portable.exe localmente em dist/
  npm run dist
  ```

> **Sem janela de CMD**: para abrir direto quando quiser via código-fonte, use os atalhos criados ou **`start_purrmodoro.bat`**.

> **Ícone na Bandeja (System Tray) & Botão Fechar (`✕`)**: ao clicar no **`✕`** para fechar, o PurrModoro **recolhe para a bandeja do sistema** mantendo o timer ativo. Clique com o botão esquerdo no ícone perto do relógio para reabrir, ou com o botão direito para pausar o timer, alternar **Sempre no Topo**, ativar/desativar **Iniciar com o Windows** (já ativo por padrão) ou encerrar de vez (`🚪 Sair do PurrModoro`).

---

## 📸 Screenshots

<table>
  <tr>
    <td align="center" width="50%">
      <strong>Modo Relógio + HUD Compacto</strong><br /><br />
      <img src="docs/screenshots/compact_hud.png" alt="Modo Compacto com Gatinho e Timer" />
    </td>
    <td align="center" width="50%">
      <strong>Modo Recolhido (Só o Gatinho + Pílula)</strong><br /><br />
      <img src="docs/screenshots/compact_collapsed.png" alt="Modo Compacto Recolhido" />
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <strong>Quartinho Isométrico 2:1 & Lojinha (Tema Cozy)</strong><br /><br />
      <img src="docs/screenshots/room_isometric_cozy.png" alt="Quartinho Isométrico Cozy" />
    </td>
    <td align="center" width="50%">
      <strong>Timer Regulável & Tema Noite (Halloween)</strong><br /><br />
      <img src="docs/screenshots/timer_adjustable.png" alt="Timer Regulável no Tema Noite" />
    </td>
  </tr>
</table>

---

## ✨ Funcionalidades

- **Modo Relógio (Transparente, Fino & Colapsável)**:
  - Widget com fundo 100% transparente ancorado acima do relógio do Windows (`alwaysOnTop`).
  - Barrinha de apoio super fina (`6px`) para o gatinho parecer estar andando direto sobre a barra de tarefas.
  - Botão **`▸` Recolher**: esconde o card do timer e deixa praticamente **só o gatinho** na tela junto de uma micro-pílula discreta (`◂` expandir, relógio, Play/Pause e `🏠` Quarto).
  - Clicar no gatinho faz carinho nele com partículas de coração, ronronar e falinhas fofas.
- **Quartinho Isométrico 2:1 (10×10) com Superfícies & Drag & Drop Livre**:
  - Diorama isométrico expandido desenhado sob medida para combinar perfeitamente com os sprites isométricos da coleção.
  - **Mesas & Prateleiras com Superfície Real**: arraste potinhos, plantinhas, luminárias e petiscos para cima de mesas e da prateleira de parede — tudo se move junto e respeita a profundidade (Z-order) automaticamente!
  - Janelas e quadros identificam automaticamente a **Parede Esquerda** e a **Parede Direita**, espelhando a perspectiva isométrica sozinhos ao arrastar de um lado para o outro!
  - Barra flutuante para espelhar (`↔`), ajustar profundidade (`⬆ / ⬇`) e guardar no inventário (`📦`), além de **5 temas desbloqueáveis** (*Cozy* inicial, *Pastel*, *Jardim Bamboo*, *Noite Mística* e o tema secreto *Galáxia Lo-Fi*).
- **Timer Pomodoro 100% Regulável & Recompensa por Tempo de Task**:
  - Regule livremente **Foco (1–180 min)**, **Pausa Curta (1–60 min)**, **Pausa Longa (1–90 min)** e **Ciclos/Longa (2–8)** — tudo salvo automaticamente!
  - Presets rápidos (*Clássico 25/5*, *Sprint 15/3*, *Deep 50/10*, *Leve 20/5*), botões **`-5m / -1m / +1m / +5m`** ao vivo, proteção contra cancelar um timer ativo ao clicar em outra fase e dica `?` explicando o método Pomodoro.
  - Se concluir o foco, o gatinho comemora com chuva de moedas; se desistir no meio, ele chora 😿.
- **Lojinha Completa & 24 Brindes Secretos (116+ colecionáveis)**:
  - **🛋️ Móveis & Decor (63 itens na loja/inventário, incluindo cafés e móveis animados)**: mesas com superfície real, luminárias, fliperama, bola de cristal, troféu, gramofone, bonsai sakura e mais.
  - **🐱 Gatinhos & Companheiros (23 skins)**: incluindo **Dino Sem Wi-Fi**, **Matcha**, **Sakura**, **Blueberry**, **Lavender**, **Cocoa** e **7 skins secretas exclusivas de apoiador** (*Cyber*, *Galaxy*, *Gold*, *Sunset* e 3 *Dinos* especiais).
  - **🎩 Chapéus (27 acessórios)**: coroa, chapéu de mago, cartola, chapéu Nuvem Mágica (brinde grátis de login Google!), além de **16 chapéus secretos de apoiador**.
  - **🐾 Amigos Pets (3 pets)**: *Coelhinho*, *Golden Retriever* e *Mãozinha Zumbi* andando pelo quarto.
  - **☕ Café & Comidinhas Interativas**:
    - Ao clicar em **Pegar**, a comidinha **gruda no cursor**: entregue direto **na boquinha** do gatinho/pet, coloque em cima de um **potinho ou mesa**, ou deixe **no chão** para eles irem andando comer sozinhos!
    - Bebidas com bônus de moedas (*Café Latte `+25%`*, *Bubble Tea de Taro `+35%`*, *Matcha Latte `+40%`* e *Cafeteira Moka `+50%`*) multiplicam a recompensa do próximo foco concluído.
- **☁️ Conta Google, Sync na Nuvem, Ofensiva Diária & Apoiador**:
  - **Login Google Real + Firestore**: salve seu quartinho na nuvem para jogar no PC e na Web com o mesmo progresso (e ganhe o **Chapéu Nuvem Mágica + 150 moedas** na primeira conexão!).
  - **Ofensiva Diária**: resgate recompensas diárias crescentes por 7 dias com **Escudo de Ofensiva** (`freezeShields`).
  - **Bilíngue (`🇧🇷 PT` / `🇺🇸 EN`)** e aba **💖 Apoiar** integrada ao Mercado Pago / Stripe para pacotes de moedas e assinatura mensal com os **24 drops secretos**.

### 🪙 Ganho de Moedas por Tempo de Task

A recompensa escala diretamente com a duração da sua task:

| Fase | Regra Base | Bônus de Duração Longa | Exemplos |
| :--- | :--- | :--- | :--- |
| **🍅 Foco** | **1 moeda / min** | `+10%` em tasks **≥ 25 min** • `+20%` em tasks **≥ 45 min** | `5m = 5` • `15m = 15` • `25m = 28` • `50m = 60` 🪙 |
| **☕ Pausa Curta** | **1 moeda / 5 min** | mínimo 1 moeda | `5m = 1` • `10m = 2` 🪙 |
| **🌙 Pausa Longa** | **1 moeda / 5 min** | mínimo 1 moeda | `15m = 3` • `20m = 4` 🪙 |

> Apoiadores VIP (**Adote um Dev**) ganham **`+20%` moedas em todo foco** + **Cafeteira Moka grátis** + `+300 🪙/mês`! Bônus de café continuam multiplicando o próximo foco concluído.

---

## 📖 Documentação

Confira os detalhes de design, projeção isométrica 2:1 e pipeline de assets em [docs/PURRMODORO_DESIGN.md](docs/PURRMODORO_DESIGN.md).
