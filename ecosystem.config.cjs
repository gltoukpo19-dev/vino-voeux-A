/**
 * Configuration PM2 — mise en ligne de VINO Vœux.
 *
 *   pm2 start ecosystem.config.cjs --env production
 *   pm2 save && pm2 startup
 *   pm2 logs vino-voeux
 */
module.exports = {
  apps: [
    {
      name: "vino-voeux",
      script: "node_modules/next/dist/bin/next",
      args: "start",
      cwd: __dirname,
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "700M",
      env: {
        NODE_ENV: "production",
        PORT: process.env.PORT || 3000,
      },
      error_file: "logs/vino-voeux-error.log",
      out_file: "logs/vino-voeux-out.log",
      time: true,
    },
  ],
};
