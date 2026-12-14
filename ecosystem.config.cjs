// PM2: two back-office processes on one server, running `next start` from this checkout. Run after `npm run build`:
//   pm2 delete vittc-console; pm2 start ecosystem.config.cjs; pm2 save
// vittc keeps its own names and ports (vittc-app 3100, vittc-console 5100) so it can share a host with
// PussyMobi (pussymobi 3000, pussymobi-admin 5001): never delete or restart the pussymobi processes from here.
// The web server in front sends console.vittc.com to 127.0.0.1:5100. Listens on this machine only: with
// TRUST_PROXY=1 a caller reaching the port directly could claim any address.
// Both processes run the scheduler timer; MariaDB named locks (`vittc-console:scheduler`, `vittc-console:game`)
// let one work at a time.
module.exports = {
  apps: [
    {
      name: "vittc-console",
      cwd: __dirname,
      script: "node_modules/next/dist/bin/next",
      args: "start -p 5100 -H 127.0.0.1",
      instances: 2,
      exec_mode: "cluster",
      max_memory_restart: "1G",
      env: { NODE_ENV: "production", TRUST_PROXY: "1" },
      // Variables from .env.production.local in this folder are loaded by Next.js at start.
    },
  ],
};
