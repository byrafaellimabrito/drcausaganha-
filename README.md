# DR CAUSA GANHA
### Assistente Jurídico Inteligente

> Sistema de assistência jurídica com IA, desenvolvido para escritórios de advocacia brasileiros.

---

## Instalação Rápida (Windows)

1. **Baixe o instalador:**  
   [⬇ INSTALAR-DRCAUSAGANHA.bat](https://raw.githubusercontent.com/byrafaellimabrito/drcausaganha-/main/INSTALAR-DRCAUSAGANHA.bat)

2. **Execute como Administrador** (clique direito → Executar como administrador)

3. **Aguarde** — o instalador faz tudo automaticamente:
   - Instala Node.js (se necessário)
   - Baixa todos os arquivos
   - Cria atalho na área de trabalho

4. **Clique no atalho** "DR CAUSA GANHA" na área de trabalho

---

## Configuração da Chave OpenAI (para voz)

Edite o arquivo `%USERPROFILE%\DRCAUSAGANHA\app\.env`:

```
OPENAI_API_KEY=sk-proj-SUA_CHAVE_AQUI
```

---

## Funcionalidades

- 💬 **Chat jurídico** com IA especializada em direito brasileiro
- 👤 **Multi-usuário** — cada usuário tem seu próprio histórico
- 📄 **Geração de PDFs** — petições, contratos, documentos
- 🔍 **Pesquisa jurídica** — jurisprudência e legislação
- 🎤 **Voz** — TTS com OpenAI (requer chave)
- 🔒 **Dados locais** — histórico salvo na própria máquina

---

## Estrutura de Dados

```
C:\Users\SEU_USUARIO\DRCAUSAGANHA\
├── app\              ← sistema
├── usuarios\         ← dados de cada usuário
│   ├── joao_silva\
│   │   ├── profile.json
│   │   ├── history.json
│   │   └── documents\
│   └── maria_souza\
├── Documents\        ← documentos gerais
└── LIGAR DR CAUSA GANHA.bat
```

---

## Requisitos

- Windows 10 ou superior
- Node.js 18+ (instalado automaticamente)
- Conexão com internet (para IA)
- Conta Claude Pro (já autenticada via Claude CLI)

---

*DR CAUSA GANHA — Sua causa, nossa especialidade.*
