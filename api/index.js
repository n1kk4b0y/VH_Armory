const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../src/server');
const { parseConfig, ConfigError } = require('../src/config');
const { SourceManager } = require('../src/providers/SourceManager');

class HostedSourceManager extends SourceManager {
  settings() {
    const env = process.env;
    if (!env.VH_SFTP_HOST_FINGERPRINT) {
      throw new ConfigError('Configure a impressão digital SSH do servidor na Vercel.');
    }
    const config = parseConfig({
      sftp: {
        enabled: true,
        host: env.VH_SFTP_HOST,
        port: Number(env.VH_SFTP_PORT),
        username: env.VH_SFTP_USERNAME,
        password: env.VH_SFTP_PASSWORD,
        remoteWorldPath: env.VH_SFTP_WORLD_PATH || '/world',
        remoteInstancePath: env.VH_SFTP_INSTANCE_PATH || '/',
        hostFingerprint: env.VH_SFTP_HOST_FINGERPRINT
      }
    }, { root: path.join(os.tmpdir(), 'vh-armory') });
    if (config.kind !== 'sftp') throw new ConfigError('Configuração SFTP de produção incompleta.');
    return config;
  }
}

module.exports = createApp(process.env.VH_SFTP_HOST
  ? { sourceManager: new HostedSourceManager() }
  : {});
