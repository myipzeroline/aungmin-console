// PM2: two back-office processes on one server, running `next start` from this checkout. Run after `npm run build`:
//   pm2 delete aungmin-console; pm2 start ecosystem.config.cjs; pm2 save
// aungmin keeps its own names and ports (aungmin-app 3400, aungmin-console 5400) so it can share a host with genz
// (genz-app 3200, genz-console 5200), vittc (vittc-app 3100, vittc-console 5100) and PussyMobi (pussymobi 3000,
// pussymobi-admin 5001): never delete or
// restart the other sites' processes from here.
// The web server in front sends the back office's domain to 127.0.0.1:5400. Listens on this machine only: with
// TRUST_PROXY=1 a caller reaching the port directly could claim any address.
// Both processes run the scheduler timer; MariaDB named locks (`aungmin-console:scheduler`, `aungmin-console:game`, ...)
// let one work at a time. Lock names are server-wide, so they must never be another site's.
module.exports = {
  apps: [
    {
      name: "aungmin-console",
      cwd: __dirname,
      script: "node_modules/next/dist/bin/next",
      args: "start -p 5400 -H 127.0.0.1",
      instances: 2,
      exec_mode: "cluster",
      max_memory_restart: "1G",
      env: { NODE_ENV: "production", TRUST_PROXY: "1" },
      // Variables from .env.production.local in this folder are loaded by Next.js at start.
    },
  ],
};
