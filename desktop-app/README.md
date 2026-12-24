# PedeMuleke Desktop (.exe)

Aplicativo Windows do Painel Admin PedeMuleke com o **Spooler de Impressão Térmica** (`desktop-spooler`) embutido em segundo plano.

## Como testar localmente
```bash
cd desktop-app
npm install
npm start -- --url=http://localhost:5173/login
```

## Como gerar o instalador `.exe` (`PedeMuleke-Setup-1.0.0.exe`)
```bash
cd desktop-app
npm install
npm run dist
```

O instalador será gerado em `desktop-app/dist-electron/PedeMuleke-Setup-1.0.0.exe`.  
Para distribuir aos clientes, suba esse arquivo para a pasta `downloads/` do bucket no Cloudflare R2.
