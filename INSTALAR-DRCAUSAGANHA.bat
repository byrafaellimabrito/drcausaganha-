@echo off
chcp 65001 > nul
title DR CAUSA GANHA — Instalador

echo.
echo  ╔══════════════════════════════════════════════════╗
echo  ║          DR CAUSA GANHA — INSTALADOR             ║
echo  ║         Assistente Jurídico Inteligente          ║
echo  ╚══════════════════════════════════════════════════╝
echo.
echo  Iniciando instalação automática...
echo.

:: ─── VERIFICAR NODE.JS ───────────────────────────────────────────────────────
echo  [1/6] Verificando Node.js...
node --version > nul 2>&1
if %errorlevel% neq 0 (
    echo  ⚠  Node.js não encontrado. Baixando instalador...
    echo.
    powershell -Command "& { Invoke-WebRequest -Uri 'https://nodejs.org/dist/v20.11.0/node-v20.11.0-x64.msi' -OutFile '%TEMP%\nodejs-installer.msi' -UseBasicParsing }"
    echo  Instalando Node.js (aguarde)...
    msiexec /i "%TEMP%\nodejs-installer.msi" /quiet /norestart
    if %errorlevel% neq 0 (
        echo  ERRO: Não foi possível instalar o Node.js automaticamente.
        echo  Acesse https://nodejs.org e instale manualmente, depois rode este instalador novamente.
        pause
        exit /b 1
    )
    echo  ✓ Node.js instalado com sucesso!
) else (
    for /f "tokens=*" %%i in ('node --version') do echo  ✓ Node.js %%i encontrado
)

:: ─── CRIAR PASTA DO SISTEMA ──────────────────────────────────────────────────
echo.
echo  [2/6] Criando estrutura de pastas...
set "INSTALL_DIR=%USERPROFILE%\DRCAUSAGANHA"
if not exist "%INSTALL_DIR%" mkdir "%INSTALL_DIR%"
if not exist "%INSTALL_DIR%\app" mkdir "%INSTALL_DIR%\app"
if not exist "%INSTALL_DIR%\usuarios" mkdir "%INSTALL_DIR%\usuarios"
if not exist "%INSTALL_DIR%\Documents" mkdir "%INSTALL_DIR%\Documents"
echo  ✓ Pastas criadas em: %INSTALL_DIR%

:: ─── BAIXAR ARQUIVOS DO SISTEMA ──────────────────────────────────────────────
echo.
echo  [3/6] Baixando arquivos do sistema...
set "APP_DIR=%INSTALL_DIR%\app"

:: Baixar do GitHub (repositório do sistema)
set "GITHUB_RAW=https://raw.githubusercontent.com/byrafaellimabrito/drcausaganha-/main"

powershell -Command "& { [Net.ServicePointManager]::SecurityProtocol = 'Tls12'; Invoke-WebRequest -Uri '%GITHUB_RAW%/server.js' -OutFile '%APP_DIR%\server.js' -UseBasicParsing }" 2>nul
powershell -Command "& { [Net.ServicePointManager]::SecurityProtocol = 'Tls12'; Invoke-WebRequest -Uri '%GITHUB_RAW%/package.json' -OutFile '%APP_DIR%\package.json' -UseBasicParsing }" 2>nul

:: Criar pasta public
if not exist "%APP_DIR%\public" mkdir "%APP_DIR%\public"
powershell -Command "& { [Net.ServicePointManager]::SecurityProtocol = 'Tls12'; Invoke-WebRequest -Uri '%GITHUB_RAW%/public/index.html' -OutFile '%APP_DIR%\public\index.html' -UseBasicParsing }" 2>nul

:: Verificar se baixou
if not exist "%APP_DIR%\server.js" (
    echo  ERRO: Não foi possível baixar os arquivos do sistema.
    echo  Verifique sua conexão com a internet e tente novamente.
    pause
    exit /b 1
)
echo  ✓ Arquivos baixados com sucesso!

:: ─── CONFIGURAR .ENV ─────────────────────────────────────────────────────────
echo.
echo  [4/6] Configurando o sistema...

if not exist "%APP_DIR%\.env" (
    echo PORT=3000 > "%APP_DIR%\.env"
    echo OPENAI_API_KEY=COLOQUE_SUA_CHAVE_OPENAI_AQUI >> "%APP_DIR%\.env"
    echo ANTHROPIC_API_KEY= >> "%APP_DIR%\.env"
    echo BASE_DIR=%INSTALL_DIR% >> "%APP_DIR%\.env"
    echo  ✓ Arquivo de configuração criado
) else (
    echo  ✓ Configuração existente mantida
)

:: ─── INSTALAR DEPENDÊNCIAS ───────────────────────────────────────────────────
echo.
echo  [5/6] Instalando dependências Node.js...
cd /d "%APP_DIR%"
call npm install --silent
if %errorlevel% neq 0 (
    echo  ERRO: Falha ao instalar dependências.
    pause
    exit /b 1
)
echo  ✓ Dependências instaladas!

:: ─── CRIAR ATALHOS E INICIALIZADORES ─────────────────────────────────────────
echo.
echo  [6/6] Criando atalhos na área de trabalho...

:: Criar script de início
set "STARTER=%INSTALL_DIR%\LIGAR DR CAUSA GANHA.bat"
echo @echo off > "%STARTER%"
echo title DR CAUSA GANHA >> "%STARTER%"
echo chcp 65001 ^> nul >> "%STARTER%"
echo echo  Iniciando DR CAUSA GANHA... >> "%STARTER%"
echo cd /d "%APP_DIR%" >> "%STARTER%"
echo start "" "http://localhost:3000" >> "%STARTER%"
echo node server.js >> "%STARTER%"

:: Criar atalho no Desktop via PowerShell
powershell -Command "& { $ws = New-Object -ComObject WScript.Shell; $s = $ws.CreateShortcut([System.IO.Path]::Combine([System.Environment]::GetFolderPath('Desktop'), 'DR CAUSA GANHA.lnk')); $s.TargetPath = '%STARTER%'; $s.WorkingDirectory = '%APP_DIR%'; $s.Description = 'DR CAUSA GANHA - Assistente Juridico'; $s.Save() }"

echo  ✓ Atalho criado na área de trabalho!

:: ─── CONCLUÍDO ───────────────────────────────────────────────────────────────
echo.
echo  ╔══════════════════════════════════════════════════╗
echo  ║           INSTALAÇÃO CONCLUÍDA!                  ║
echo  ╠══════════════════════════════════════════════════╣
echo  ║                                                  ║
echo  ║  ✓ DR CAUSA GANHA instalado em:                  ║
echo  ║    %INSTALL_DIR%
echo  ║                                                  ║
echo  ║  PRÓXIMOS PASSOS:                                ║
echo  ║  1. Clique no atalho "DR CAUSA GANHA"            ║
echo  ║     na área de trabalho para iniciar             ║
echo  ║                                                  ║
echo  ║  2. Configure sua chave OpenAI em:               ║
echo  ║    %APP_DIR%\.env
echo  ║                                                  ║
echo  ╚══════════════════════════════════════════════════╝
echo.

set /p ABRIR="Deseja iniciar o DR CAUSA GANHA agora? (S/N): "
if /i "%ABRIR%"=="S" (
    start "" "%STARTER%"
)

echo.
echo  Pressione qualquer tecla para fechar...
pause > nul
