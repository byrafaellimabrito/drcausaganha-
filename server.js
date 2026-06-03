const express = require('express');
const path = require('path');
const fs = require('fs');
const { spawn, exec } = require('child_process');
const os = require('os');

require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const APP_NAME = 'DR CAUSA GANHA';
const USER_NAME = process.env.USER_NAME || 'Usuario';

// ─── PASTAS DE DADOS ─────────────────────────────────────────────────────────
const BASE_DIR = process.env.BASE_DIR || path.join(os.homedir(), 'DRCAUSAGANHA');
const DOCS_DIR = path.join(BASE_DIR, 'Documents');
const USUARIOS_DIR = path.join(BASE_DIR, 'usuarios');

[BASE_DIR, DOCS_DIR, USUARIOS_DIR].forEach(d => {
  if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
});

app.use(express.json({ limit: '50mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ─── HEALTH ───────────────────────────────────────────────────────────────────
app.get('/api/health', async (req, res) => {
  const health = {
    status: 'operational',
    app: APP_NAME,
    server: 'ok',
    claude: 'ok',
    openai: 'unknown',
    pdf_generation: true,
    task_execution: true,
    timestamp: new Date().toISOString()
  };

  // Checar OpenAI
  if (process.env.OPENAI_API_KEY && !process.env.OPENAI_API_KEY.includes('COLOQUE')) {
    try {
      const https = require('https');
      const result = await new Promise((resolve) => {
        const req = https.request({
          hostname: 'api.openai.com', path: '/v1/models',
          headers: { 'Authorization': `Bearer ${process.env.OPENAI_API_KEY}` }
        }, res => resolve(res.statusCode));
        req.on('error', () => resolve(0));
        req.end();
      });
      health.openai = result === 200 ? 'ok' : 'invalid_key';
    } catch(e) { health.openai = 'error'; }
  } else {
    health.openai = 'no_key';
  }

  res.json(health);
});

// ─── USUÁRIOS ─────────────────────────────────────────────────────────────────
app.get('/api/users', (req, res) => {
  try {
    const users = fs.readdirSync(USUARIOS_DIR)
      .filter(f => fs.statSync(path.join(USUARIOS_DIR, f)).isDirectory())
      .map(name => {
        const infoPath = path.join(USUARIOS_DIR, name, 'profile.json');
        const info = fs.existsSync(infoPath) ? JSON.parse(fs.readFileSync(infoPath)) : {};
        return { id: name, ...info };
      });
    res.json({ users });
  } catch(e) { res.json({ users: [] }); }
});

app.post('/api/users/register', (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: 'Nome obrigatório' });

  const userId = name.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');
  const userDir = path.join(USUARIOS_DIR, userId);

  if (!fs.existsSync(userDir)) {
    fs.mkdirSync(userDir, { recursive: true });
    fs.mkdirSync(path.join(userDir, 'documents'), { recursive: true });
    const profile = {
      name, userId,
      createdAt: new Date().toISOString(),
      lastAccess: new Date().toISOString()
    };
    fs.writeFileSync(path.join(userDir, 'profile.json'), JSON.stringify(profile, null, 2));
    console.log(`[${APP_NAME}] Novo usuário registrado: ${name}`);
  } else {
    // Atualizar último acesso
    const infoPath = path.join(userDir, 'profile.json');
    if (fs.existsSync(infoPath)) {
      const info = JSON.parse(fs.readFileSync(infoPath));
      info.lastAccess = new Date().toISOString();
      fs.writeFileSync(infoPath, JSON.stringify(info, null, 2));
    }
  }

  res.json({ success: true, userId, userDir });
});

app.get('/api/users/:userId/history', (req, res) => {
  const histPath = path.join(USUARIOS_DIR, req.params.userId, 'history.json');
  if (fs.existsSync(histPath)) {
    res.json(JSON.parse(fs.readFileSync(histPath)));
  } else {
    res.json({ conversations: [] });
  }
});

app.post('/api/users/:userId/history', (req, res) => {
  const userDir = path.join(USUARIOS_DIR, req.params.userId);
  if (!fs.existsSync(userDir)) fs.mkdirSync(userDir, { recursive: true });
  const histPath = path.join(userDir, 'history.json');
  fs.writeFileSync(histPath, JSON.stringify(req.body, null, 2));
  res.json({ success: true });
});

// ─── CHAT ─────────────────────────────────────────────────────────────────────
app.post('/api/chat', async (req, res) => {
  const { message, system, history = [], userId } = req.body;
  if (!message) return res.status(400).json({ error: 'Mensagem obrigatória' });

  console.log(`[${APP_NAME}] Chat - usuário: ${userId || 'anônimo'} | msg: ${message.substring(0,50)}...`);

  // Estratégia 1: Claude CLI
  try {
    const systemPrompt = system || `Você é o ${APP_NAME}, assistente jurídico inteligente para o direito brasileiro. Responda em português de forma profissional e objetiva.`;

    // Construir contexto com histórico
    let fullPrompt = systemPrompt + '\n\n';
    if (history.length > 0) {
      const recentHistory = history.slice(-10);
      recentHistory.forEach(h => {
        fullPrompt += (h.role === 'user' ? 'Usuário: ' : 'Assistente: ') + h.content + '\n';
      });
    }
    fullPrompt += 'Usuário: ' + message + '\nAssistente:';

    const result = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('timeout')), 60000);

      const proc = spawn('claude', [
        '--print', '--model', 'claude-sonnet-4-6', fullPrompt
      ], { shell: true, env: process.env });

      let out = '', err = '';
      proc.stdout.on('data', d => out += d.toString());
      proc.stderr.on('data', d => err += d.toString());
      proc.on('close', code => {
        clearTimeout(timeout);
        if (code === 0 && out.trim()) resolve(out.trim());
        else reject(new Error(err || 'Claude CLI falhou'));
      });
    });

    return res.json({ response: result, model: 'claude-sonnet-4-6' });

  } catch(cliErr) {
    console.error(`[${APP_NAME}] Claude CLI erro: ${cliErr.message}`);

    // Estratégia 2: API Anthropic direta
    if (process.env.ANTHROPIC_API_KEY && process.env.ANTHROPIC_API_KEY.length > 10) {
      try {
        const https = require('https');
        const messages = [];

        if (history.length > 0) {
          history.slice(-10).forEach(h => {
            messages.push({ role: h.role, content: h.content });
          });
        }
        messages.push({ role: 'user', content: message });

        const body = JSON.stringify({
          model: 'claude-sonnet-4-6',
          max_tokens: 2048,
          system: system || `Você é o ${APP_NAME}, assistente jurídico inteligente.`,
          messages
        });

        const result = await new Promise((resolve, reject) => {
          const req = https.request({
            hostname: 'api.anthropic.com',
            path: '/v1/messages',
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-api-key': process.env.ANTHROPIC_API_KEY,
              'anthropic-version': '2023-06-01',
              'Content-Length': Buffer.byteLength(body)
            }
          }, (r) => {
            let data = '';
            r.on('data', d => data += d);
            r.on('end', () => {
              try {
                const parsed = JSON.parse(data);
                if (parsed.content && parsed.content[0]) resolve(parsed.content[0].text);
                else reject(new Error('API sem resposta'));
              } catch(e) { reject(e); }
            });
          });
          req.on('error', reject);
          req.write(body);
          req.end();
        });

        return res.json({ response: result, model: 'claude-sonnet-api' });
      } catch(apiErr) {
        console.error(`[${APP_NAME}] API direta erro: ${apiErr.message}`);
      }
    }

    return res.status(500).json({
      error: 'Serviço indisponível',
      response: 'Desculpe, não consegui processar sua mensagem. Verifique se o servidor está configurado corretamente.',
      details: cliErr.message
    });
  }
});

// ─── ARQUIVOS ─────────────────────────────────────────────────────────────────
app.get('/api/files', (req, res) => {
  const dir = req.query.userId
    ? path.join(USUARIOS_DIR, req.query.userId, 'documents')
    : DOCS_DIR;
  try {
    const files = fs.readdirSync(dir).map(f => {
      const s = fs.statSync(path.join(dir, f));
      return { name: f, size: s.size, modified: s.mtime };
    });
    res.json({ files });
  } catch(e) { res.json({ files: [] }); }
});

// ─── CLIMA ────────────────────────────────────────────────────────────────────
app.get('/api/weather', async (req, res) => {
  const city = req.query.city || 'Brasil';
  try {
    const https = require('https');
    const data = await new Promise((resolve, reject) => {
      https.get(`https://wttr.in/${encodeURIComponent(city)}?format=j1`, (r) => {
        let d = '';
        r.on('data', c => d += c);
        r.on('end', () => { try { resolve(JSON.parse(d)); } catch(e) { reject(e); } });
      }).on('error', reject);
    });
    const w = data.current_condition[0];
    res.json({
      city, temp: w.temp_C, feels_like: w.FeelsLikeC,
      description: w.weatherDesc[0].value, humidity: w.humidity
    });
  } catch(e) {
    res.json({ city, temp: '—', description: 'Indisponível', error: e.message });
  }
});

// ─── TTS ──────────────────────────────────────────────────────────────────────
app.post('/api/tts', async (req, res) => {
  if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY.includes('COLOQUE')) {
    return res.status(503).json({ error: 'Chave OpenAI não configurada' });
  }
  const { text, voice = 'onyx' } = req.body;
  try {
    const https = require('https');
    const body = JSON.stringify({ model: 'tts-1', input: text, voice });
    const chunks = [];
    await new Promise((resolve, reject) => {
      const r = https.request({
        hostname: 'api.openai.com', path: '/v1/audio/speech', method: 'POST',
        headers: {
          'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
          'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body)
        }
      }, (response) => {
        response.on('data', c => chunks.push(c));
        response.on('end', resolve);
      });
      r.on('error', reject);
      r.write(body); r.end();
    });
    const audio = Buffer.concat(chunks);
    res.set({ 'Content-Type': 'audio/mpeg', 'Content-Length': audio.length });
    res.send(audio);
  } catch(e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── INICIAR ──────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log('');
  console.log('╔══════════════════════════════════════════╗');
  console.log('║         DR CAUSA GANHA — ONLINE          ║');
  console.log('╠══════════════════════════════════════════╣');
  console.log(`║  Acesse: http://localhost:${PORT}             ║`);
  console.log(`║  Dados:  ${BASE_DIR.substring(0,34)}  ║`);
  console.log('╚══════════════════════════════════════════╝');
  console.log('');
});
